import { describe, expect, it } from 'vitest'
import { flatRelief, reliefFromDepth, RELIEF_SIZE } from './relief'

const SIZE = RELIEF_SIZE

const solid = (r: number, g: number, b: number) => {
  const pixels = new Uint8ClampedArray(SIZE * SIZE * 4)

  for (let i = 0; i < SIZE * SIZE; i++) pixels.set([r, g, b, 255], i * 4)

  return pixels
}

const depthWithNearBlob = (centerX: number, centerY: number) => {
  const bytes = new Uint8Array(SIZE * SIZE)

  for (let i = 0; i < bytes.length; i++) {
    const distance = Math.hypot((i % SIZE) - centerX, Math.floor(i / SIZE) - centerY)
    bytes[i] = distance < 50 ? 230 : 40
  }

  return bytes
}

describe('flatRelief', () => {
  it('has no depth and no subject', () => {
    const relief = flatRelief(solid(120, 120, 120))

    expect(new Set(relief.depth)).toEqual(new Set([0.5]))
    expect(relief.body).toEqual([0.5, 0.6])
  })

  it('only counts as foliage when the photo is really green', () => {
    expect(flatRelief(solid(60, 150, 50)).foliage).toBe(true)
    expect(flatRelief(solid(150, 120, 100)).foliage).toBe(false)
  })
})

describe('reliefFromDepth', () => {
  it('keeps the depth between 0 and 1', () => {
    const relief = reliefFromDepth(solid(120, 120, 120), depthWithNearBlob(80, 90), SIZE, SIZE)

    expect(Math.min(...relief.depth)).toBeGreaterThanOrEqual(0)
    expect(Math.max(...relief.depth)).toBeLessThanOrEqual(1)
  })

  it('puts the subject where the near part is', () => {
    const relief = reliefFromDepth(solid(120, 120, 120), depthWithNearBlob(80, 90), SIZE, SIZE)

    expect(relief.body[0]).toBeCloseTo(80 / SIZE, 1)
    expect(relief.body[1]).toBeCloseTo(90 / SIZE, 1)
  })

  it('falls back to the center when nothing is near', () => {
    const bytes = new Uint8Array(SIZE * SIZE).fill(60)

    expect(reliefFromDepth(solid(120, 120, 120), bytes, SIZE, SIZE).body).toEqual([0.5, 0.6])
  })
})
