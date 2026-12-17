import { describe, expect, it } from 'vitest'
import { boxBlur, dilate, erode, smoothstep, stretch } from './filters'
import { pushPull } from './push-pull'

describe('smoothstep', () => {
  it('stays inside 0 and 1', () => {
    expect(smoothstep(0.2, 0.8, 0)).toBe(0)
    expect(smoothstep(0.2, 0.8, 1)).toBe(1)
    expect(smoothstep(0.2, 0.8, 0.5)).toBeCloseTo(0.5)
  })
})

describe('boxBlur', () => {
  it('does not change a flat image', () => {
    const flat = new Float32Array(16 * 16).fill(0.7)

    for (const value of boxBlur(flat, 16, 3)) expect(value).toBeCloseTo(0.7)
  })

  it('spreads a single point', () => {
    const image = new Float32Array(16 * 16)
    image[8 * 16 + 8] = 1
    const blurred = boxBlur(image, 16, 2)

    expect(blurred[8 * 16 + 8]).toBeLessThan(1)
    expect(blurred[8 * 16 + 9]).toBeGreaterThan(0)
  })
})

describe('dilate and erode', () => {
  it('grow and shrink a shape', () => {
    const image = new Float32Array(16 * 16)
    image[8 * 16 + 8] = 1

    expect(dilate(image, 16, 1)[8 * 16 + 9]).toBe(1)
    expect(erode(dilate(image, 16, 1), 16, 1)[8 * 16 + 8]).toBe(1)
    expect(erode(image, 16, 1)[8 * 16 + 8]).toBe(0)
  })
})

describe('stretch', () => {
  it('uses the whole range', () => {
    const values = Float32Array.from({ length: 100 }, (_, i) => 10 + i)
    const stretched = stretch(values)

    expect(Math.min(...stretched)).toBe(0)
    expect(Math.max(...stretched)).toBe(1)
  })
})

describe('pushPull', () => {
  it('fills an empty area with the colors around it', () => {
    const size = 16
    const colors = new Float32Array(size * size * 3)
    const weight = new Float32Array(size * size).fill(1)

    for (let i = 0; i < size * size; i++) colors.set([200, 100, 50], i * 3)

    for (let y = 6; y < 10; y++) {
      for (let x = 6; x < 10; x++) {
        colors.set([0, 0, 0], (y * size + x) * 3)
        weight[y * size + x] = 0
      }
    }

    const filled = pushPull(colors, weight, size)
    const center = (8 * size + 8) * 3

    expect(filled[center]).toBeCloseTo(200, 0)
    expect(filled[center + 1]).toBeCloseTo(100, 0)
  })
})
