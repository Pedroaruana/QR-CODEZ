import { describe, expect, it } from 'vitest'
import { createMatrix } from './matrix'
import { luma, paletteFromPixels, type Rgb } from './palette'
import { readCode } from './read-code.test-helper'
import { renderCode } from './render'

const solidPhoto = (color: Rgb) => {
  const data = new Uint8ClampedArray(64 * 64 * 4)
  for (let i = 0; i < data.length; i += 4) data.set([...color, 255], i)
  return { size: 64, data }
}

const PHOTOS: Record<string, Rgb> = {
  red: [220, 40, 30],
  blue: [30, 110, 220],
  yellow: [255, 224, 20],
  green: [60, 140, 50],
  black: [8, 8, 8],
  white: [250, 250, 250],
}

describe('paletteFromPixels', () => {
  it.each(Object.entries(PHOTOS))('keeps enough contrast with a %s photo', (_, color) => {
    const photo = solidPhoto(color)
    const palette = paletteFromPixels(photo.data)

    expect(luma(palette.light) - luma(palette.dark)).toBeGreaterThan(0.45)
    expect(readCode(renderCode(createMatrix('https://a.co/x'), { palette, photo }))).toBe('https://a.co/x')
  })
})
