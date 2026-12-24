import { describe, expect, it } from 'vitest'
import { wrapLines } from './draw'

const upTo = (length: number) => (line: string) => line.length <= length

describe('wrapLines', () => {
  it('breaks between words when the line is full', () => {
    expect(wrapLines('aponte a camera para ver', upTo(12))).toEqual(['aponte a', 'camera para', 'ver'])
  })

  it('keeps a word that is too long alone in its line', () => {
    expect(wrapLines('um paralelepipedo aqui', upTo(8))).toEqual(['um', 'paralelepipedo', 'aqui'])
  })

  it('ignores extra spaces and an empty text', () => {
    expect(wrapLines('  oi   voce  ', upTo(20))).toEqual(['oi voce'])
    expect(wrapLines('   ', upTo(20))).toEqual([])
  })
})
