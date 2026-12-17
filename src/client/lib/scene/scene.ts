import { createProgram, createTexture } from './gl'
import { DUST_FRAGMENT, DUST_VERTEX, HALO_FRAGMENT, HALO_VERTEX, PHOTO_FRAGMENT, PHOTO_VERTEX } from './shaders'

const DUST_COUNT = 150
const MAX_FRAME_TIME = 0.25

export type Scene = {
  setPhoto: (photo: HTMLCanvasElement) => void
  dispose: () => void
}

export const createScene = (canvas: HTMLCanvasElement, stage: HTMLElement): Scene | null => {
  const gl = canvas.getContext('webgl2', { antialias: true, premultipliedAlpha: true })

  if (!gl) return null

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const photoProgram = createProgram(gl, PHOTO_VERTEX, PHOTO_FRAGMENT)
  const haloProgram = createProgram(gl, HALO_VERTEX, HALO_FRAGMENT)
  const dustProgram = createProgram(gl, DUST_VERTEX, DUST_FRAGMENT)
  const photoTexture = createTexture(gl, 0)

  let hasPhoto = false
  let time = 0
  let last = performance.now()
  let frame = 0
  let pointer = [0, 0]
  const camera = { yaw: 0, pitch: 0.06, x: 0, y: 0 }

  const onPointerMove = (event: PointerEvent) => {
    pointer = [(event.clientX / window.innerWidth) * 2 - 1, 1 - (event.clientY / window.innerHeight) * 2]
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

    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)

    gl.useProgram(haloProgram.program)
    gl.uniform2f(haloProgram.uniform('uCenter'), ...center)
    gl.uniform2f(haloProgram.uniform('uHalf'), ...half)
    gl.uniform1f(haloProgram.uniform('uFade'), 1)
    gl.drawArrays(gl.TRIANGLES, 0, 6)

    if (!reducedMotion) {
      gl.useProgram(dustProgram.program)
      gl.uniform2f(dustProgram.uniform('uCenter'), ...center)
      gl.uniform2f(dustProgram.uniform('uHalf'), ...half)
      gl.uniform1f(dustProgram.uniform('uTime'), time)
      gl.uniform1f(dustProgram.uniform('uPoint'), dpr)
      gl.uniform1f(dustProgram.uniform('uFade'), 1)
      gl.drawArrays(gl.POINTS, 0, DUST_COUNT)
    }

    if (!hasPhoto) return

    gl.disable(gl.BLEND)
    gl.useProgram(photoProgram.program)
    gl.uniform2f(photoProgram.uniform('uCenter'), ...center)
    gl.uniform2f(photoProgram.uniform('uHalf'), ...half)
    gl.uniform1f(photoProgram.uniform('uYaw'), camera.yaw * 0.6)
    gl.uniform1f(photoProgram.uniform('uPitch'), camera.pitch * 0.6)
    gl.uniform1f(photoProgram.uniform('uZoom'), 0.9)
    gl.uniform1f(photoProgram.uniform('uDrop'), reducedMotion ? 0 : -Math.sin(time * 0.7) * 0.012)
    gl.uniform1i(photoProgram.uniform('uPhoto'), 0)
    gl.drawArrays(gl.TRIANGLES, 0, 6)
  }

  const step = (now: number) => {
    frame = requestAnimationFrame(step)

    const dt = Math.max(0, Math.min((now - last) / 1000, MAX_FRAME_TIME))
    last = now

    if (!reducedMotion) time += dt

    const ease = 1 - Math.exp(-dt * 5)
    camera.x += ((pointer[0] ?? 0) - camera.x) * ease
    camera.y += ((pointer[1] ?? 0) - camera.y) * ease

    const swayX = reducedMotion ? 0 : Math.sin(time * 0.95) * 0.24
    const swayY = reducedMotion ? 0 : Math.cos(time * 0.7) * 0.1

    camera.yaw += (swayX + camera.x * 0.22 - camera.yaw) * ease
    camera.pitch += (0.06 + swayY - camera.y * 0.13 - camera.pitch) * ease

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
      hasPhoto = true
    },
    dispose: () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', onPointerMove)
      gl.deleteTexture(photoTexture)
      gl.deleteProgram(photoProgram.program)
      gl.deleteProgram(haloProgram.program)
      gl.deleteProgram(dustProgram.program)
    },
  }
}
