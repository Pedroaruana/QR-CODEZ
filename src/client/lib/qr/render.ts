import type { Matrix } from './matrix'
import { darken, DEFAULT_PALETTE, lighten, mix, scaleColor, type Palette, type Rgb } from './palette'

export type CodeImage = {
  width: number
  data: Uint8ClampedArray<ArrayBuffer>
}

export type PhotoPixels = {
  size: number
  data: Uint8ClampedArray
}

type RenderOptions = {
  scale?: number
  palette?: Palette
  photo?: PhotoPixels
}

// thinner than the usual 4 modules so the code has no big white frame around it
const MARGIN = 1
const CORNER = 1.5

const noise = (col: number, row: number) => {
  const value = Math.sin(col * 12.9898 + row * 78.233) * 43758.5453
  return value - Math.floor(value)
}

const isFinder = (matrix: Matrix, col: number, row: number) =>
  (col < 7 && row < 7) || (col >= matrix.size - 7 && row < 7) || (col < 7 && row >= matrix.size - 7)

export const renderCode = (matrix: Matrix, options: RenderOptions = {}): CodeImage => {
  const { scale = 12, palette = DEFAULT_PALETTE, photo } = options
  const modules = matrix.size + MARGIN * 2
  const width = modules * scale
  const data = new Uint8ClampedArray(width * width * 4)

  const localColor = (x: number, y: number): Rgb | null => {
    if (!photo) return null

    const px = Math.floor(((x + 0.5) / modules) * photo.size)
    const py = Math.floor(((y + 0.5) / modules) * photo.size)
    const at = (py * photo.size + px) * 4

    return [photo.data[at] ?? 0, photo.data[at + 1] ?? 0, photo.data[at + 2] ?? 0]
  }

  const moduleColor = (x: number, y: number): Rgb => {
    const col = x - MARGIN
    const row = y - MARGIN
    const local = localColor(x, y)
    const inside = col >= 0 && row >= 0 && col < matrix.size && row < matrix.size

    if (!inside || !matrix.isDark(row, col)) {
      return local ? mix(palette.light, lighten(local, 0.86), 0.22) : palette.light
    }

    if (isFinder(matrix, col, row)) return palette.accent

    const shade = scaleColor(palette.dark, 0.68 + noise(x, y) * 0.55)

    return darken(local ? mix(shade, darken(local, 0.26), 0.22) : shade, 0.34)
  }

  const colors = Array.from({ length: modules * modules }, (_, i) => moduleColor(i % modules, Math.floor(i / modules)))
  const radius = CORNER * scale

  const cornerAlpha = (x: number, y: number) => {
    const dx = Math.max(radius - x, x - (width - radius), 0)
    const dy = Math.max(radius - y, y - (width - radius), 0)
    return Math.min(1, Math.max(0, radius - Math.hypot(dx, dy) + 0.5)) * 255
  }

  for (let y = 0; y < width; y++) {
    for (let x = 0; x < width; x++) {
      const color = colors[Math.floor(y / scale) * modules + Math.floor(x / scale)] ?? palette.light

      data.set([...color, cornerAlpha(x + 0.5, y + 0.5)], (y * width + x) * 4)
    }
  }

  return { width, data }
}
