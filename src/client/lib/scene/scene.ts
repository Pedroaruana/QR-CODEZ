import { paletteFromPixels, type Palette } from '../qr/palette'
import type { Matrix } from '../qr/matrix'
import { CUTOUT_SIZE, type Cutout } from '../photo/cutout'
import { pixelsOf } from '../photo/pixels'
import { RELIEF_SIZE, type Relief } from '../photo/relief'
import { createProgram, createTexture } from './gl'
import {
  DUST_FRAGMENT,
  DUST_VERTEX,
  HALO_FRAGMENT,
  HALO_VERTEX,
  LEAF_FRAGMENT,
  LEAF_VERTEX,
  PHOTO_FRAGMENT,
  PHOTO_VERTEX,
  PLANE_FRAGMENT,
  PLANE_VERTEX,
} from './shaders'

const DUST_COUNT = 150
const LEAF_COUNT = 30
const MAX_FRAME_TIME = 0.25
const FLIP_SECONDS = 2.8
const CODE_MARGIN = 1

export type CodeStyle = {
  palette?: Palette | 'photo'
  shape?: 'square' | 'dot'
}

export type Scene = {
  setPhoto: (photo: HTMLCanvasElement) => void
  setRelief: (relief: Relief) => void
  setCutout: (cutout: Cutout | null) => void
  setCode: (matrix: Matrix) => void
  setCodeStyle: (style: CodeStyle) => void
  toggleCode: (point?: [number, number]) => void
  showCode: (show: boolean) => void
  // how much depth and movement the photo has, from 0 to 1, changes are eased
  setStage: (depth: number, life: number) => void
  setView: (yaw: number, pitch: number) => void
  view: () => { yaw: number; pitch: number }
  dispose: () => void
}

const smooth = (v: number) => v * v * (3 - 2 * v)
const toUnit = (color: readonly number[]) => color.map(v => v / 255) as [number, number, number]

// while the html is written at build time there is no browser to ask, so the page is written as if it could
export const supportsWebgl = () =>
  typeof document === 'undefined' || Boolean(document.createElement('canvas').getContext('webgl2'))

export const createScene = (canvas: HTMLCanvasElement, stage: HTMLElement): Scene | null => {
  const gl = canvas.getContext('webgl2', { antialias: true, premultipliedAlpha: true })

  if (!gl) return null

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const photoProgram = createProgram(gl, PHOTO_VERTEX, PHOTO_FRAGMENT)
  const planeProgram = createProgram(gl, PLANE_VERTEX, PLANE_FRAGMENT)
  const haloProgram = createProgram(gl, HALO_VERTEX, HALO_FRAGMENT)
  const dustProgram = createProgram(gl, DUST_VERTEX, DUST_FRAGMENT)
  const leafProgram = createProgram(gl, LEAF_VERTEX, LEAF_FRAGMENT)
  const photoTexture = createTexture(gl, 0)
  const codeTexture = createTexture(gl, 1)
  const depthTexture = createTexture(gl, 2)
  const lifeTexture = createTexture(gl, 3)
  const maskTexture = createTexture(gl, 4)
  const plateTexture = createTexture(gl, 5)

  let hasPhoto = false
  let grid = 0
  let photoPalette: Palette | null = null
  let codePalette: Palette | 'photo' = 'photo'
  let shape = 0
  let flip = 0
  let flipTarget = 0
  let origin: [number, number] = [0.5, 0.5]
  let birth = 1
  let blend = 0
  let cutout: Cutout | null = null
  let cutoutAmount = 0
  let foliage = false
  let body: [number, number] = [0.5, 0.6]
  let time = 0
  let last = performance.now()
  let frame = 0
  let pointer: [number, number] = [0, 0]
  let stageTarget: [number, number] = [1, 1]
  let [depth, life] = stageTarget
  const view = { yaw: 0, pitch: 0.06 }
  const camera = { yaw: 0, pitch: 0.06, x: 0, y: 0 }

  const onPointerMove = (event: PointerEvent) => {
    pointer = [(event.clientX / window.innerWidth) * 2 - 1, 1 - (event.clientY / window.innerHeight) * 2]
  }

  const applyColors = (program: typeof photoProgram) => {
    const palette = codePalette === 'photo' ? photoPalette : codePalette

    if (!palette) return

    gl.uniform3f(program.uniform('uDark'), ...toUnit(palette.dark))
    gl.uniform3f(program.uniform('uPale'), ...toUnit(palette.light))
    gl.uniform3f(program.uniform('uAccent'), ...toUnit(palette.accent))
    gl.uniform1f(program.uniform('uPhotoMix'), codePalette === 'photo' ? 1 : 0)
    gl.uniform1f(program.uniform('uShape'), shape)
    gl.uniform1i(program.uniform('uGrid'), grid)
    gl.uniform1i(program.uniform('uPhoto'), 0)
    gl.uniform1i(program.uniform('uCode'), 1)
  }

  const draw = () => {
    const dpr = Math.min(window.devicePixelRatio, 2)
    const width = Math.round(window.innerWidth * dpr)
    const height = Math.round(window.innerHeight * dpr)

    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
    }

    gl.viewport(0, 0, width, height)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)

    const rect = stage.getBoundingClientRect()

    if (!rect.width || rect.bottom < -rect.height * 0.3 || rect.top > window.innerHeight) return

    const center: [number, number] = [
      ((rect.left + rect.width / 2) / window.innerWidth) * 2 - 1,
      1 - ((rect.top + rect.height / 2) / window.innerHeight) * 2,
    ]
    const half: [number, number] = [rect.width / window.innerWidth, rect.height / window.innerHeight]
    const eased = smooth(flip)
    const rest = 1 - eased

    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    gl.disable(gl.DEPTH_TEST)

    if (hasPhoto && grid && flip === 1) {
      gl.useProgram(planeProgram.program)
      gl.uniform2f(planeProgram.uniform('uCenter'), ...center)
      gl.uniform2f(planeProgram.uniform('uHalf'), ...half)
      applyColors(planeProgram)
      gl.drawArrays(gl.TRIANGLES, 0, 6)
      return
    }

    gl.useProgram(haloProgram.program)
    gl.uniform2f(haloProgram.uniform('uCenter'), ...center)
    gl.uniform2f(haloProgram.uniform('uHalf'), ...half)
    gl.uniform1f(haloProgram.uniform('uFade'), rest)
    gl.drawArrays(gl.TRIANGLES, 0, 6)

    if (!reducedMotion) {
      gl.useProgram(dustProgram.program)
      gl.uniform2f(dustProgram.uniform('uCenter'), ...center)
      gl.uniform2f(dustProgram.uniform('uHalf'), ...half)
      gl.uniform1f(dustProgram.uniform('uTime'), time)
      gl.uniform1f(dustProgram.uniform('uPoint'), dpr)
      gl.uniform1f(dustProgram.uniform('uFade'), rest)
      gl.drawArrays(gl.POINTS, 0, DUST_COUNT)
    }

    if (!hasPhoto) return

    const ceiling = window.innerWidth < 820 ? 140 : 180
    const columns =
      flip === 0 && birth >= 1 ? 1 : grid ? grid * Math.max(2, Math.min(6, Math.floor(ceiling / grid))) : 1

    gl.disable(gl.BLEND)
    gl.enable(gl.DEPTH_TEST)
    gl.depthFunc(gl.LEQUAL)
    gl.useProgram(photoProgram.program)
    gl.uniform2f(photoProgram.uniform('uCenter'), ...center)
    gl.uniform2f(photoProgram.uniform('uHalf'), ...half)
    gl.uniform2f(photoProgram.uniform('uOrigin'), ...origin)
    gl.uniform1i(photoProgram.uniform('uColumns'), columns)
    gl.uniform1f(photoProgram.uniform('uFlip'), flip)
    gl.uniform1f(photoProgram.uniform('uBirth'), birth)
    gl.uniform1f(photoProgram.uniform('uYaw'), camera.yaw * 0.6 * rest * depth)
    gl.uniform1f(photoProgram.uniform('uPitch'), camera.pitch * 0.6 * rest * depth)
    gl.uniform1f(photoProgram.uniform('uZoom'), 0.9 + 0.1 * eased)
    gl.uniform1f(photoProgram.uniform('uDrop'), reducedMotion ? 0 : -Math.sin(time * 0.7) * 0.012 * rest * life)

    const viewX = -camera.yaw * 0.36
    const viewY = (camera.pitch - 0.06) * 0.36
    const tooFar = Math.max(1, Math.hypot(viewX, viewY) / 0.07)

    gl.uniform1i(photoProgram.uniform('uDepth'), 2)
    gl.uniform1i(photoProgram.uniform('uLife'), 3)
    gl.uniform1f(photoProgram.uniform('uTime'), time)
    gl.uniform1f(photoProgram.uniform('uMotion'), reducedMotion ? 0 : life)
    gl.uniform1i(photoProgram.uniform('uMask'), 4)
    gl.uniform1i(photoProgram.uniform('uPlate'), 5)
    gl.uniform1f(photoProgram.uniform('uCutout'), cutout ? smooth(cutoutAmount) * depth : 0)
    gl.uniform2f(photoProgram.uniform('uBase'), ...(cutout?.anchor ?? [0.5, 0.5]))
    gl.uniform1f(photoProgram.uniform('uBlend'), smooth(blend) * depth)
    gl.uniform2f(photoProgram.uniform('uBody'), ...body)
    gl.uniform2f(photoProgram.uniform('uView'), (viewX / tooFar) * rest * depth, (viewY / tooFar) * rest * depth)
    gl.uniform1f(
      photoProgram.uniform('uPulse'),
      (reducedMotion ? 0.08 : (0.07 + Math.sin(time * 1.1) * 0.05) * rest) * depth,
    )
    gl.uniform2f(photoProgram.uniform('uLightDir'), -0.8 + camera.x * 0.5, -0.6 - camera.y * 0.3)
    applyColors(photoProgram)
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 30, columns * columns)

    if (!foliage || reducedMotion) return

    gl.enable(gl.BLEND)
    gl.depthMask(false)
    gl.useProgram(leafProgram.program)
    gl.uniform2f(leafProgram.uniform('uCenter'), ...center)
    gl.uniform2f(leafProgram.uniform('uHalf'), ...half)
    gl.uniform1f(leafProgram.uniform('uTime'), time)
    gl.uniform1f(leafProgram.uniform('uPoint'), (dpr * rect.width) / 560)
    gl.uniform1f(leafProgram.uniform('uYaw'), camera.yaw * 0.6 * rest * depth)
    gl.uniform1f(leafProgram.uniform('uPitch'), camera.pitch * 0.6 * rest * depth)
    gl.uniform1f(leafProgram.uniform('uZoom'), 0.9 + 0.1 * eased)
    gl.uniform1f(leafProgram.uniform('uDrop'), -Math.sin(time * 0.7) * 0.012 * rest * life)
    gl.uniform1f(leafProgram.uniform('uCutout'), cutout ? smooth(cutoutAmount) * depth : 0)
    gl.uniform1f(leafProgram.uniform('uFade'), Math.max(0, 1 - eased * 3) * birth * life)
    gl.uniform1i(leafProgram.uniform('uPhoto'), 0)
    gl.uniform1i(leafProgram.uniform('uDepth'), 2)
    gl.uniform1i(leafProgram.uniform('uMask'), 4)
    gl.drawArrays(gl.POINTS, 0, LEAF_COUNT)
    gl.depthMask(true)
  }

  const step = (now: number) => {
    frame = requestAnimationFrame(step)

    const dt = Math.max(0, Math.min((now - last) / 1000, MAX_FRAME_TIME))
    last = now

    if (!reducedMotion) time += dt

    if (flip !== flipTarget) {
      const advance = reducedMotion ? 1 : dt / FLIP_SECONDS
      flip = flipTarget > flip ? Math.min(flipTarget, flip + advance) : Math.max(flipTarget, flip - advance)
    }

    const ease = 1 - Math.exp(-dt * 5)
    camera.x += (pointer[0] - camera.x) * ease
    camera.y += (pointer[1] - camera.y) * ease

    const settle = reducedMotion ? 1 : 1 - Math.exp(-dt * 3)
    depth += (stageTarget[0] - depth) * settle
    life += (stageTarget[1] - life) * settle

    const swayX = reducedMotion ? 0 : Math.sin(time * 0.95) * 0.24 * depth
    const swayY = reducedMotion ? 0 : Math.cos(time * 0.7) * 0.1 * depth

    camera.yaw += (view.yaw + swayX + camera.x * 0.22 - camera.yaw) * ease
    camera.pitch += (view.pitch + swayY - camera.y * 0.13 - camera.pitch) * ease
    birth = Math.min(1, birth + dt / 2)
    blend = Math.min(1, blend + dt / 1.6)
    if (cutout) cutoutAmount = reducedMotion ? 1 : Math.min(1, cutoutAmount + dt / 1.4)

    draw()
  }

  window.addEventListener('pointermove', onPointerMove)
  frame = requestAnimationFrame(step)

  return {
    setPhoto: photo => {
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, photoTexture)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, photo)
      gl.generateMipmap(gl.TEXTURE_2D)
      photoPalette = paletteFromPixels(pixelsOf(photo, 64))
      hasPhoto = true
      flip = flipTarget = 0
      birth = reducedMotion ? 1 : 0
      cutout = null
      cutoutAmount = 0
    },
    setRelief: relief => {
      gl.activeTexture(gl.TEXTURE2)
      gl.bindTexture(gl.TEXTURE_2D, depthTexture)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, RELIEF_SIZE, RELIEF_SIZE, 0, gl.RED, gl.FLOAT, relief.depth)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      body = relief.body
      foliage = relief.foliage
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
      gl.activeTexture(gl.TEXTURE3)
      gl.bindTexture(gl.TEXTURE_2D, lifeTexture)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, RELIEF_SIZE, RELIEF_SIZE, 0, gl.RG, gl.UNSIGNED_BYTE, relief.life)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4)
      blend = reducedMotion ? 1 : 0
    },
    setCutout: next => {
      cutout = next
      cutoutAmount = 0

      if (!next) return

      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
      gl.activeTexture(gl.TEXTURE4)
      gl.bindTexture(gl.TEXTURE_2D, maskTexture)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, CUTOUT_SIZE, CUTOUT_SIZE, 0, gl.RED, gl.UNSIGNED_BYTE, next.mask)
      gl.generateMipmap(gl.TEXTURE_2D)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4)

      gl.activeTexture(gl.TEXTURE5)
      gl.bindTexture(gl.TEXTURE_2D, plateTexture)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, CUTOUT_SIZE, CUTOUT_SIZE, 0, gl.RGBA, gl.UNSIGNED_BYTE, next.plate)
      gl.generateMipmap(gl.TEXTURE_2D)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    },
    setCode: matrix => {
      grid = matrix.size + CODE_MARGIN * 2
      const data = new Uint8Array(grid * grid * 4).fill(255)

      for (let y = 0; y < grid; y++) {
        for (let x = 0; x < grid; x++) {
          const col = x - CODE_MARGIN
          const row = y - CODE_MARGIN
          const inside = col >= 0 && row >= 0 && col < matrix.size && row < matrix.size

          data[(y * grid + x) * 4] = inside && matrix.isDark(row, col) ? 255 : 0
        }
      }

      gl.activeTexture(gl.TEXTURE1)
      gl.bindTexture(gl.TEXTURE_2D, codeTexture)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, grid, grid, 0, gl.RGBA, gl.UNSIGNED_BYTE, data)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
    },
    setCodeStyle: style => {
      if (style.palette) codePalette = style.palette
      if (style.shape) shape = style.shape === 'dot' ? 1 : 0
    },
    toggleCode: (point = [0.5, 0.5]) => {
      if (!hasPhoto || !grid) return
      if (flip === 0 || flip === 1) origin = point
      flipTarget = flipTarget === 0 ? 1 : 0
    },
    showCode: show => {
      if (hasPhoto && grid) flipTarget = show ? 1 : 0
    },
    setStage: (nextDepth, nextLife) => {
      stageTarget = [nextDepth, nextLife]
    },
    setView: (yaw, pitch) => {
      view.yaw = Math.min(0.32, Math.max(-0.32, yaw))
      view.pitch = Math.min(0.26, Math.max(-0.14, pitch))
    },
    view: () => ({ ...view }),
    dispose: () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', onPointerMove)
      gl.deleteTexture(photoTexture)
      gl.deleteTexture(codeTexture)
      gl.deleteTexture(depthTexture)
      gl.deleteTexture(lifeTexture)
      gl.deleteTexture(maskTexture)
      gl.deleteTexture(plateTexture)
      for (const { program } of [photoProgram, planeProgram, haloProgram, dustProgram, leafProgram])
        gl.deleteProgram(program)
    },
  }
}
