import { at, boxBlur, dilate, smoothstep, stretch } from '../image/filters'

export const RELIEF_SIZE = 256

export type Relief = {
  depth: Float32Array
  body: [number, number]
}

export const flatRelief = (): Relief => ({
  depth: new Float32Array(RELIEF_SIZE * RELIEF_SIZE).fill(0.5),
  body: [0.5, 0.6],
})

// the depth is dilated and blurred on purpose: sharp edges would tear the photo when it moves
export const reliefFromDepth = (bytes: ArrayLike<number>, width: number, height: number): Relief => {
  const size = RELIEF_SIZE
  const raw = new Float32Array(size * size).map((_, i) => {
    const x = Math.floor((((i % size) + 0.5) / size) * width)
    const y = Math.floor(((Math.floor(i / size) + 0.5) / size) * height)

    return at(bytes, y * width + x) / 255
  })

  const depth = boxBlur(boxBlur(dilate(stretch(raw), size, 5), size, 9), size, 9)

  let weight = 0
  let sumX = 0
  let sumY = 0

  depth.forEach((value, i) => {
    const near = smoothstep(0.55, 0.8, value)

    weight += near
    sumX += (((i % size) + 0.5) / size) * near
    sumY += ((Math.floor(i / size) + 0.5) / size) * near
  })

  return { depth, body: weight > 50 ? [sumX / weight, sumY / weight] : [0.5, 0.6] }
}
