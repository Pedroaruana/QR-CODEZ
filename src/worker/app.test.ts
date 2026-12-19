import { describe, expect, it, vi } from 'vitest'
import { Hono } from 'hono'
import { createApp } from './app'
import { AppError } from './errors'

const env = {} as Env

describe('health route', () => {
  it('answers ok', async () => {
    const response = await createApp().request('/api/health', {}, env)

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ status: 'ok' })
  })
})

describe('errors', () => {
  it('answers unknown api routes with a json 404', async () => {
    const response = await createApp().request('/api/nada', {}, env)

    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({
      error: { code: 'not_found', message: 'Não encontramos o que você procura.' },
    })
  })

  it('turns an AppError into its status and code', async () => {
    const app = createApp()
    app.get('/api/limite', () => {
      throw new AppError(413, 'payload_too_large', 'A foto passa de 15 MB.')
    })

    const response = await app.request('/api/limite', {}, env)

    expect(response.status).toBe(413)
    expect(await response.json()).toEqual({ error: { code: 'payload_too_large', message: 'A foto passa de 15 MB.' } })
  })

  it('hides the details of an unexpected error', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const app = createApp()
    app.get('/api/quebra', () => {
      throw new Error('segredo: senha do banco')
    })

    const response = await app.request('/api/quebra', {}, env)
    const text = await response.text()

    expect(response.status).toBe(500)
    expect(text).not.toContain('segredo')
    expect(JSON.parse(text).error.code).toBe('internal')
    expect(spy).toHaveBeenCalled()
    spy.mockRestore()
  })

  it('is a plain hono app, so it can be mounted anywhere', () => {
    expect(createApp()).toBeInstanceOf(Hono)
  })
})
