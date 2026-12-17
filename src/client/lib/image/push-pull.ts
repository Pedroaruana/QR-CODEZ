import { at } from './filters'

const CHANNELS = 3

// fills the empty pixels (weight 0) from the filled ones, going down to a tiny image and back up
export const pushPull = (values: Float32Array, weight: Float32Array, size: number): Float32Array => {
  if (size === 1) return values

  const half = size / 2
  const smaller = new Float32Array(half * half * CHANNELS)
  const smallerWeight = new Float32Array(half * half)

  for (let y = 0; y < half; y++) {
    for (let x = 0; x < half; x++) {
      const children = [
        y * 2 * size + x * 2,
        y * 2 * size + x * 2 + 1,
        (y * 2 + 1) * size + x * 2,
        (y * 2 + 1) * size + x * 2 + 1,
      ]
      const total = children.reduce((sum, child) => sum + at(weight, child), 0)

      smallerWeight[y * half + x] = Math.min(1, total)

      if (!total) continue

      for (let k = 0; k < CHANNELS; k++) {
        const sum = children.reduce((acc, child) => acc + at(values, child * CHANNELS + k) * at(weight, child), 0)
        smaller[(y * half + x) * CHANNELS + k] = sum / total
      }
    }
  }

  const filled = pushPull(smaller, smallerWeight, half)
  const out = new Float32Array(size * size * CHANNELS)

  for (let y = 0; y < size; y++) {
    const cy = Math.min(half - 1, Math.max(0, (y + 0.5) / 2 - 0.5))
    const y0 = Math.floor(cy)
    const y1 = Math.min(half - 1, y0 + 1)

    for (let x = 0; x < size; x++) {
      const cx = Math.min(half - 1, Math.max(0, (x + 0.5) / 2 - 0.5))
      const x0 = Math.floor(cx)
      const x1 = Math.min(half - 1, x0 + 1)
      const i = y * size + x
      const own = at(weight, i)

      for (let k = 0; k < CHANNELS; k++) {
        const top =
          at(filled, (y0 * half + x0) * CHANNELS + k) * (1 - (cx - x0)) +
          at(filled, (y0 * half + x1) * CHANNELS + k) * (cx - x0)
        const bottom =
          at(filled, (y1 * half + x0) * CHANNELS + k) * (1 - (cx - x0)) +
          at(filled, (y1 * half + x1) * CHANNELS + k) * (cx - x0)

        out[i * CHANNELS + k] =
          at(values, i * CHANNELS + k) * own + (top * (1 - (cy - y0)) + bottom * (cy - y0)) * (1 - own)
      }
    }
  }

  return out
}
