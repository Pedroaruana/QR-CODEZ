export type Rgb = [number, number, number]

export type Palette = {
  dark: Rgb
  accent: Rgb
  light: Rgb
}

export const PALETTES = {
  ink: { dark: [13, 20, 43], accent: [26, 48, 107], light: [235, 240, 252] },
  forest: { dark: [18, 51, 33], accent: [8, 28, 20], light: [235, 242, 224] },
  ember: { dark: [115, 23, 15], accent: [61, 8, 13], light: [252, 237, 219] },
  graphite: { dark: [18, 18, 20], accent: [0, 0, 0], light: [242, 242, 242] },
} satisfies Record<string, Palette>

export const DEFAULT_PALETTE: Palette = PALETTES.ink

export const luma = ([r, g, b]: Rgb) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255

export const mix = (from: Rgb, to: Rgb, amount: number): Rgb => [
  from[0] + (to[0] - from[0]) * amount,
  from[1] + (to[1] - from[1]) * amount,
  from[2] + (to[2] - from[2]) * amount,
]

export const scaleColor = ([r, g, b]: Rgb, factor: number): Rgb => [r * factor, g * factor, b * factor]

export const darken = (color: Rgb, max: number) => scaleColor(color, Math.min(1, max / Math.max(luma(color), 0.001)))

export const lighten = (color: Rgb, min: number) => {
  const current = luma(color)
  return current < min ? mix(color, [255, 255, 255], (min - current) / (1 - current)) : color
}

const hueOf = ([r, g, b]: Rgb, max: number, min: number) => {
  if (max === min) return 0
  const delta = max - min
  const hue = max === r ? (g - b) / delta : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4
  return ((hue + 6) % 6) / 6
}

// saturates the color and then brings it to the wanted brightness
const tint = (color: Rgb, target: number): Rgb => {
  const gray = luma(color) * 255
  const vivid = color.map(v => Math.min(255, Math.max(0, gray + (v - gray) * 2.2))) as Rgb
  return scaleColor(vivid, target / Math.max(luma(vivid), 0.001)).map(v => Math.min(255, v)) as Rgb
}

const average = (colors: Rgb[]): Rgb =>
  colors.reduce<Rgb>(
    (total, color) => [
      total[0] + color[0] / colors.length,
      total[1] + color[1] / colors.length,
      total[2] + color[2] / colors.length,
    ],
    [0, 0, 0],
  )

export const paletteFromPixels = (data: Uint8ClampedArray): Palette => {
  const pixels: Rgb[] = []

  for (let i = 0; i < data.length; i += 4) pixels.push([data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0])

  const hues = Array.from({ length: 12 }, (_, index) => ({ index, weight: 0, sum: [0, 0, 0] as Rgb }))

  for (const color of pixels) {
    const max = Math.max(...color)
    const min = Math.min(...color)
    const saturation = max ? (max - min) / max : 0
    const weight = saturation * saturation * (1 - Math.abs(luma(color) - 0.45))
    const hue = hues[Math.floor(hueOf(color, max, min) * 12) % 12]

    if (!hue) continue

    hue.weight += weight
    hue.sum = [hue.sum[0] + color[0] * weight, hue.sum[1] + color[1] * weight, hue.sum[2] + color[2] * weight]
  }

  const byWeight = hues.filter(hue => hue.weight > 0).sort((a, b) => b.weight - a.weight)
  const byLight = [...pixels].sort((a, b) => luma(a) - luma(b))
  const shadows = average(byLight.slice(0, Math.ceil(pixels.length / 4)))
  const highlights = average(byLight.slice(-Math.ceil(pixels.length / 5)))
  const [first] = byWeight
  const main = first && first.weight >= pixels.length * 0.01 ? scaleColor(first.sum, 1 / first.weight) : shadows

  const distance = (index: number) => {
    const gap = Math.abs(index - (first?.index ?? 0))
    return Math.min(gap, 12 - gap)
  }

  const second = byWeight
    .filter(hue => distance(hue.index) >= 2 && hue.weight > (first?.weight ?? 0) * 0.04)
    .sort((a, b) => b.weight * distance(b.index) - a.weight * distance(a.index))[0]

  return {
    dark: tint(main, 0.27),
    accent: tint(second ? scaleColor(second.sum, 1 / second.weight) : main, 0.21),
    light: mix(lighten(main, 0.84), lighten(highlights, 0.9), 0.35),
  }
}
