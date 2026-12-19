import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from './app'
import { AppError } from './errors'

const database = (first: () => Promise<unknown>) => ({ DB: { prepare: () => ({ first }) } }) as unknown as Env
const env = database(async () => ({ 1: 1 }))

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

type Logged = { level: string; event: string; [key: string]: unknown }

const logged: Logged[] = []

beforeEach(() => {
  logged.length = 0

  for (const method of ['log', 'warn', 'error'] as const) {
    vi.spyOn(console, method).mockImplementation(line => {
      logged.push(JSON.parse(String(line)) as Logged)
    })
  }
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('health route', () => {
  it('answers ok', async () => {
    const response = await createApp().request('/api/health', {}, env)

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ status: 'ok' })
  })

  it('answers 503 when the database does not respond, so a deploy does not look healthy', async () => {
    const failing = database(async () => {
      throw new Error('D1 is down')
    })
    const response = await createApp().request('/api/health', {}, failing)

    expect(response.status).toBe(503)
    expect(await response.json()).toEqual({
      error: {
        code: 'unavailable',
        message: 'O banco de dados não respondeu.',
        requestId: expect.stringMatching(UUID),
      },
    })
  })
})

describe('request id', () => {
  it('gives every response its own id', async () => {
    const app = createApp()
    const first = await app.request('/api/health', {}, env)
    const second = await app.request('/api/health', {}, env)

    expect(first.headers.get('x-request-id')).toMatch(UUID)
    expect(first.headers.get('x-request-id')).not.toBe(second.headers.get('x-request-id'))
  })

  it('puts the same id in the error body and in the header', async () => {
    const response = await createApp().request('/api/nada', {}, env)
    const { error } = (await response.json()) as { error: { requestId: string } }

    expect(error.requestId).toBe(response.headers.get('x-request-id'))
  })
})

describe('errors', () => {
  it('answers unknown api routes with a json 404', async () => {
    const response = await createApp().request('/api/nada', {}, env)

    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({
      error: {
        code: 'not_found',
        message: 'Não encontramos o que você procura.',
        requestId: expect.stringMatching(UUID),
      },
    })
  })

  it('turns an AppError into its status and code', async () => {
    const app = createApp()
    app.get('/api/limite', () => {
      throw new AppError(413, 'payload_too_large', 'A foto passa de 15 MB.')
    })

    const response = await app.request('/api/limite', {}, env)

    expect(response.status).toBe(413)
    expect(await response.json()).toMatchObject({
      error: { code: 'payload_too_large', message: 'A foto passa de 15 MB.' },
    })
  })

  it('hides the details of an unexpected error from the person', async () => {
    const app = createApp()
    app.get('/api/quebra', () => {
      throw new Error('segredo: senha do banco')
    })

    const response = await app.request('/api/quebra', {}, env)
    const text = await response.text()

    expect(response.status).toBe(500)
    expect(text).not.toContain('segredo')
    expect(JSON.parse(text).error.code).toBe('internal')
  })
})

describe('logs', () => {
  it('writes one line per request with the status and how long it took', async () => {
    await createApp().request('/api/health', {}, env)
    const line = logged.find(entry => entry.event === 'request')

    expect(line).toMatchObject({ level: 'info', method: 'GET', path: '/api/health', status: 200 })
    expect(line?.requestId).toMatch(UUID)
    expect(typeof line?.ms).toBe('number')
  })

  it('keeps the query string out of the logs', async () => {
    await createApp().request('/api/health?token=segredo123', {}, env)

    expect(JSON.stringify(logged)).not.toContain('segredo123')
  })

  it('logs the real error with the request id when something breaks', async () => {
    const app = createApp()
    app.get('/api/quebra', () => {
      throw new Error('falhou de verdade')
    })

    const response = await app.request('/api/quebra', {}, env)
    const failure = logged.find(entry => entry.event === 'unexpected_error')

    expect(failure).toMatchObject({ level: 'error', message: 'falhou de verdade' })
    expect(failure?.requestId).toBe(response.headers.get('x-request-id'))
    expect(typeof failure?.stack).toBe('string')
  })

  it('logs a failed request as an error and an expected one as a warning', async () => {
    const app = createApp()
    app.get('/api/quebra', () => {
      throw new Error('x')
    })
    app.get('/api/recusa', () => {
      throw new AppError(400, 'bad_request', 'Pedido inválido.')
    })

    await app.request('/api/quebra', {}, env)
    await app.request('/api/recusa', {}, env)

    expect(logged.filter(entry => entry.event === 'request').map(entry => entry.level)).toEqual(['error', 'info'])
    expect(logged.find(entry => entry.event === 'app_error')).toMatchObject({ level: 'warn', code: 'bad_request' })
  })
})
