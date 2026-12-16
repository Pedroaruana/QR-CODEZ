import type { Matrix } from './matrix'

export type CodeImage = {
  width: number
  data: Uint8ClampedArray<ArrayBuffer>
}

// thinner than the usual 4 modules so the code has no big white frame around it
const MARGIN = 1

export const renderCode = (matrix: Matrix, scale = 12): CodeImage => {
  const modules = matrix.size + MARGIN * 2
  const width = modules * scale
  const data = new Uint8ClampedArray(width * width * 4)

  for (let y = 0; y < width; y++) {
    for (let x = 0; x < width; x++) {
      const col = Math.floor(x / scale) - MARGIN
      const row = Math.floor(y / scale) - MARGIN
      const inside = col >= 0 && row >= 0 && col < matrix.size && row < matrix.size
      const value = inside && matrix.isDark(row, col) ? 10 : 245

      data.set([value, value, value, 255], (y * width + x) * 4)
    }
  }

  return { width, data }
}
