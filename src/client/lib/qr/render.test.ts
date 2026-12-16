import { describe, expect, it } from 'vitest'
import { createMatrix } from './matrix'
import { readCode } from './read-code.test-helper'
import { renderCode } from './render'

const LINKS = [
  'https://a.co/x',
  'https://example.com/f/7Kq2xa',
  'https://example.com/um-endereco-bem-comprido-para-testar/com-varias-partes?origem=cartao&numero=123456',
  'https://example.com/aniversário-do-joão',
]

describe('renderCode', () => {
  it.each(LINKS)('can be read back: %s', link => {
    expect(readCode(renderCode(createMatrix(link)))).toBe(link)
  })
})
