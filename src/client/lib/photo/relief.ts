import { at, boxBlur, dilate, smoothstep, stretch } from '../image/filters'

export const RELIEF_SIZE = 256

export type Relief = {
  depth: Float32Array
  // red is how much the wind moves the pixel, green is how much the subject breathes
  life: Uint8Array
  body: [number, number]
  foliage: boolean
}

const describe = (pixels: Uint8ClampedArray, depth: Float32Array): Omit<Relief, 'depth'> => {
  const size = RELIEF_SIZE
  const wind = new Float32Array(size * size)
  const subject = new Float32Array(size * size)
  let greens = 0
  let weight = 0
  let sumX = 0
  let sumY = 0

  for (let i = 0; i < size * size; i++) {
    const r = at(pixels, i * 4) / 255
    const g = at(pixels, i * 4 + 1) / 255
    const b = at(pixels, i * 4 + 2) / 255
    const green = smoothstep(0.03, 0.11, g - b) * smoothstep(-0.03, 0.03, g - r)
    const near = smoothstep(0.55, 0.8, at(depth, i))

    subject[i] = near
    wind[i] = green * (1 - near * 0.7)
    greens += green
    weight += near
    sumX += (((i % size) + 0.5) / size) * near
    sumY += ((Math.floor(i / size) + 0.5) / size) * near
  }

  const blurred = [boxBlur(wind, size, 3), boxBlur(subject, size, 6)]
  const life = new Uint8Array(size * size * 2)

  blurred.forEach((channel, k) => channel.forEach((value, i) => (life[i * 2 + k] = value * 255)))

  return {
    life,
    body: weight > 50 ? [sumX / weight, sumY / weight] : [0.5, 0.6],
    foliage: greens / (size * size) > 0.12,
  }
}

export const flatRelief = (pixels: Uint8ClampedArray): Relief => {
  const depth = new Float32Array(RELIEF_SIZE * RELIEF_SIZE).fill(0.5)

  return { depth, ...describe(pixels, depth) }
}

// the depth is dilated and blurred on purpose: sharp edges would tear the photo when it moves
export const reliefFromDepth = (
  pixels: Uint8ClampedArray,
  bytes: ArrayLike<number>,
  width: number,
  height: number,
): Relief => {
  const size = RELIEF_SIZE
  const raw = new Float32Array(size * size).map((_, i) => {
    const x = Math.floor((((i % size) + 0.5) / size) * width)
    const y = Math.floor(((Math.floor(i / size) + 0.5) / size) * height)

    return at(bytes, y * width + x) / 255
  })

  const depth = boxBlur(boxBlur(dilate(stretch(raw), size, 5), size, 9), size, 9)

  return { depth, ...describe(pixels, depth) }
}
