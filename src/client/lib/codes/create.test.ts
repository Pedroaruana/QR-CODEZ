import { describe, expect, it } from 'vitest'
import { codeAddresses, codeForm, type NewCode } from './create'

const code: NewCode = {
  photo: new File([new Uint8Array([1])], 'foto.jpg', { type: 'image/jpeg' }),
  destination: 'photo',
  link: 'https://example.com',
  message: 'oi',
  challenge: 'token',
}

describe('codeForm', () => {
  it('uses the field names the api reads', () => {
    const form = codeForm(code)

    expect([...form.keys()].sort()).toEqual(['cf-turnstile-response', 'destination', 'link', 'message', 'photo'])
    expect(form.get('cf-turnstile-response')).toBe('token')
  })

  it('leaves out the link of a photo code, and the message of a link code', () => {
    expect(codeForm(code).get('link')).toBe('')
    expect(codeForm(code).get('message')).toBe('oi')
    expect(codeForm({ ...code, destination: 'link' }).get('link')).toBe('https://example.com')
    expect(codeForm({ ...code, destination: 'link' }).get('message')).toBe('')
  })
})

describe('codeAddresses', () => {
  it('keeps the secret after the # in the panel address', () => {
    const { page, panel } = codeAddresses('https://qr.test', { id: 'abc', token: 'segredo' })

    expect(page).toBe('https://qr.test/f/abc')
    expect(panel).toBe('https://qr.test/painel/abc#segredo')
    expect(new URL(panel).pathname).not.toContain('segredo')
  })
})
