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

export type Shape = 'square' | 'dot'

type RenderOptions = {
  shape?: Shape
  scale?: number
  palette?: Palette
  photo?: PhotoPixels
}

// thinner than the usual 4 modules so the code has no big white frame around it
const MARGIN = 1
const CORNER = 1.5
const DOT_RADIUS = 0.52

type ModuleStyle = {
  color: Rgb
  light: Rgb
  dot: boolean
}

const noise = (col: number, row: number) => {
  const value = Math.sin(col * 12.9898 + row * 78.233) * 43758.5453
  return value - Math.floor(value)
}

const isFinder = (matrix: Matrix, col: number, row: number) =>
  (col < 7 && row < 7) || (col >= matrix.size - 7 && row < 7) || (col < 7 && row >= matrix.size - 7)

export const renderCode = (matrix: Matrix, options: RenderOptions = {}): CodeImage => {
  const { scale = 12, palette = DEFAULT_PALETTE, photo, shape = 'square' } = options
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

  const moduleStyle = (x: number, y: number): ModuleStyle => {
    const col = x - MARGIN
    const row = y - MARGIN
    const local = localColor(x, y)
    const light = local ? mix(palette.light, lighten(local, 0.86), 0.22) : palette.light
    const inside = col >= 0 && row >= 0 && col < matrix.size && row < matrix.size

    if (!inside || !matrix.isDark(row, col)) return { color: light, light, dot: false }
    if (isFinder(matrix, col, row)) return { color: palette.accent, light, dot: false }

    const shade = scaleColor(palette.dark, 0.68 + noise(x, y) * 0.55)
    const color = darken(local ? mix(shade, darken(local, 0.26), 0.22) : shade, 0.34)

    // dots cover less area, so they need to be a bit darker to still be read
    return shape === 'dot' ? { color: darken(color, 0.22), light, dot: true } : { color, light, dot: false }
  }

  const styles = Array.from({ length: modules * modules }, (_, i) => moduleStyle(i % modules, Math.floor(i / modules)))

  const pixelColor = (x: number, y: number) => {
    const style = styles[Math.floor(y / scale) * modules + Math.floor(x / scale)]

    if (!style) return palette.light
    if (!style.dot) return style.color

    const distance = Math.hypot((x % scale) + 0.5 - scale / 2, (y % scale) + 0.5 - scale / 2)
    const coverage = Math.min(1, Math.max(0, DOT_RADIUS * scale - distance + 0.5))

    return mix(style.light, style.color, coverage)
  }
  const radius = CORNER * scale

  const cornerAlpha = (x: number, y: number) => {
    const dx = Math.max(radius - x, x - (width - radius), 0)
    const dy = Math.max(radius - y, y - (width - radius), 0)
    return Math.min(1, Math.max(0, radius - Math.hypot(dx, dy) + 0.5)) * 255
  }

  for (let y = 0; y < width; y++) {
    for (let x = 0; x < width; x++) {
      data.set([...pixelColor(x, y), cornerAlpha(x + 0.5, y + 0.5)], (y * width + x) * 4)
    }
  }

  return { width, data }
}
