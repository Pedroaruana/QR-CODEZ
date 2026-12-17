export const clamp01 = (value: number) => Math.min(1, Math.max(0, value))

export const smoothstep = (from: number, to: number, value: number) => {
  const x = clamp01((value - from) / (to - from))
  return x * x * (3 - 2 * x)
}

export const at = (values: ArrayLike<number>, index: number) => values[index] ?? 0

const separable = (
  values: Float32Array,
  size: number,
  pass: (source: Float32Array, step: number, jump: number) => Float32Array,
) => pass(pass(values, 1, size), size, 1)

export const boxBlur = (values: Float32Array, size: number, radius: number) =>
  separable(values, size, (source, step, jump) => {
    const out = new Float32Array(source.length)

    for (let line = 0; line < size; line++) {
      const base = line * jump
      let sum = at(source, base) * (radius + 1)

      for (let k = 1; k <= radius; k++) sum += at(source, base + Math.min(size - 1, k) * step)

      for (let i = 0; i < size; i++) {
        out[base + i * step] = sum / (2 * radius + 1)
        sum +=
          at(source, base + Math.min(size - 1, i + radius + 1) * step) -
          at(source, base + Math.max(0, i - radius) * step)
      }
    }

    return out
  })

const windowFilter = (values: Float32Array, size: number, radius: number, pick: (a: number, b: number) => number) =>
  separable(values, size, (source, step, jump) => {
    const out = new Float32Array(source.length)

    for (let line = 0; line < size; line++) {
      for (let i = 0; i < size; i++) {
        let value = at(source, line * jump + i * step)

        for (let k = Math.max(0, i - radius); k <= Math.min(size - 1, i + radius); k++) {
          value = pick(value, at(source, line * jump + k * step))
        }

        out[line * jump + i * step] = value
      }
    }

    return out
  })

export const dilate = (values: Float32Array, size: number, radius: number) =>
  windowFilter(values, size, radius, Math.max)

export const erode = (values: Float32Array, size: number, radius: number) =>
  windowFilter(values, size, radius, Math.min)

export const stretch = (values: Float32Array, low = 0.01, high = 0.99) => {
  const sorted = Float32Array.from(values).sort()
  const min = at(sorted, Math.floor(values.length * low))
  const max = at(sorted, Math.floor(values.length * high))

  return values.map(value => clamp01((value - min) / (max - min || 1)))
}
