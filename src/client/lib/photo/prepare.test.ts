import { describe, expect, it } from 'vitest'
import { MAX_BYTES, squareCrop, validateFile } from './prepare'

const fileOf = (type: string, size: number) => new File([new Uint8Array(size)], 'foto', { type })

describe('validateFile', () => {
  it('accepts a normal photo', () => {
    expect(validateFile(fileOf('image/jpeg', 2_000_000))).toBeNull()
    expect(validateFile(fileOf('image/png', MAX_BYTES))).toBeNull()
  })

  it('refuses what is not an image', () => {
    expect(validateFile(fileOf('application/pdf', 1000))).toMatch(/não é uma imagem/)
    expect(validateFile(fileOf('', 1000))).toMatch(/não é uma imagem/)
  })

  it('refuses a photo over the size limit', () => {
    expect(validateFile(fileOf('image/jpeg', MAX_BYTES + 1))).toMatch(/15 MB/)
  })
})

describe('squareCrop', () => {
  it('keeps the center of a wide photo', () => {
    expect(squareCrop(4000, 3000)).toEqual({ x: 500, y: 0, side: 3000 })
  })

  it('keeps the center of a tall photo', () => {
    expect(squareCrop(3000, 4000)).toEqual({ x: 0, y: 500, side: 3000 })
  })

  it('does not move a photo that is already square', () => {
    expect(squareCrop(1200, 1200)).toEqual({ x: 0, y: 0, side: 1200 })
  })
})
