import { describe, expect, it } from 'vitest'
import { CUTOUT_SIZE, prepareCutout } from './cutout'

const SIZE = CUTOUT_SIZE

const circle = (cx: number, cy: number, radius: number) => (x: number, y: number) =>
  Math.hypot(x - cx, y - cy) <= radius ? 255 : 0

const makeAlpha = (...shapes: ((x: number, y: number) => number)[]) => {
  const alpha = new Uint8Array(SIZE * SIZE)

  for (let i = 0; i < alpha.length; i++) {
    alpha[i] = Math.max(...shapes.map(shape => shape(i % SIZE, Math.floor(i / SIZE))))
  }

  return alpha
}

const photo = () => {
  const pixels = new Uint8ClampedArray(SIZE * SIZE * 4)

  for (let i = 0; i < SIZE * SIZE; i++) pixels.set([(i % SIZE) / 2, 120, 90, 255], i * 4)

  return pixels
}

const cut = (alpha: Uint8Array) => prepareCutout(photo(), alpha, SIZE, SIZE)

describe('prepareCutout', () => {
  it('finds nothing when the model sees no subject', () => {
    expect(cut(makeAlpha(() => 0))).toBeNull()
  })

  it('ignores a subject that is only a speck', () => {
    expect(cut(makeAlpha(circle(256, 256, 24)))).toBeNull()
  })

  it('ignores a mask that covers the whole photo', () => {
    expect(cut(makeAlpha(() => 255))).toBeNull()
  })

  it('ignores several scattered blobs with no main subject', () => {
    const blobs = [60, 190, 320, 450].flatMap(x => [90, 380].map(y => circle(x, y, 45)))

    expect(cut(makeAlpha(...blobs))).toBeNull()
  })

  it('ignores a soft mask where the model is not sure', () => {
    const soft = (x: number, y: number) =>
      Math.hypot(x - 256, y - 256) <= 75 ? 255 : Math.hypot(x - 256, y - 256) <= 230 ? 100 : 0

    expect(cut(makeAlpha(soft))).toBeNull()
  })

  it('accepts one clear subject and finds where it is', () => {
    const result = cut(makeAlpha(circle(256, 300, 130)))

    expect(result).not.toBeNull()
    expect(result?.anchor[0]).toBeCloseTo(0.5, 1)
    expect(result?.anchor[1]).toBeCloseTo(300 / SIZE, 1)
    expect(result?.mask[300 * SIZE + 256]).toBe(255)
    expect(result?.mask[10 * SIZE + 10]).toBe(0)
  })

  it('drops a small stray blob next to the subject', () => {
    const result = cut(makeAlpha(circle(300, 300, 130), circle(50, 50, 16)))

    expect(result).not.toBeNull()
    expect(result?.mask[50 * SIZE + 50]).toBe(0)
  })

  it('closes small holes inside the subject', () => {
    const withHole = (x: number, y: number) => (Math.hypot(x - 256, y - 256) <= 20 ? 0 : circle(256, 256, 140)(x, y))
    const result = cut(makeAlpha(withHole))

    expect(result?.mask[256 * SIZE + 256]).toBe(255)
  })

  it('rebuilds the background where the subject was', () => {
    const result = cut(makeAlpha(circle(256, 300, 130)))
    const at = (x: number, y: number) => result?.plate[(y * SIZE + x) * 4] ?? 0

    expect(result?.plate).toHaveLength(SIZE * SIZE * 4)
    // the photo goes from 0 on the left to 127 on the right, the middle should stay in between
    expect(at(256, 300)).toBeGreaterThan(70)
    expect(at(256, 300)).toBeLessThan(180)
    expect(result?.plate[3]).toBe(255)
  })
})
