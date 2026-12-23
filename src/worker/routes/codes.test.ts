import { eq } from 'drizzle-orm'
import type { PlatformProxy } from 'wrangler'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ApiErrorBody, CodeView, CreateCodeResponse, PanelView } from '../../shared/api'
import { MAX_MESSAGE, MAX_PHOTO_BYTES, MAX_REPORT_DETAIL } from '../../shared/codes'
import { createApp } from '../app'
import { createDb, type Db } from '../db'
import { codes, reads, reports } from '../db/schema'
import { openTestEnv } from '../db/test-env'
import { hashToken } from '../lib/token'

const text = (value: string) => Uint8Array.from(value, character => character.charCodeAt(0))

const segment = (marker: number, payload: Uint8Array) => {
  const length = payload.length + 2

  return Uint8Array.from([0xff, marker, length >> 8, length & 255, ...payload])
}

// a small jpeg with a camera segment that must not reach the bucket
const jpeg = Uint8Array.from([
  0xff,
  0xd8,
  ...segment(0xe0, text('JFIF\0')),
  ...segment(0xe1, text('Exif\0\0GPSLatitude')),
  ...segment(0xda, Uint8Array.from([0, 0])),
  0x12,
  0x34,
  0xff,
  0xd9,
])

let proxy: PlatformProxy<Env>
let db: Db
let app: ReturnType<typeof createApp>
let allowed = true
let reportAllowed = true

const env = () =>
  ({
    ...proxy.env,
    TURNSTILE_SECRET: 'secret-for-tests',
    CREATE_LIMITER: { limit: async () => ({ success: allowed }) },
    REPORT_LIMITER: { limit: async () => ({ success: reportAllowed }) },
  }) as Env

type Fields = Record<string, string | null>

const send = (fields: Fields = {}, photo: Uint8Array | null = jpeg, type = 'image/jpeg') => {
  const form = new FormData()

  if (photo) form.set('photo', new File([new Uint8Array(photo)], 'photo.jpg', { type }))

  for (const [name, value] of Object.entries({ 'cf-turnstile-response': 'ok', ...fields })) {
    if (value !== null) form.set(name, value)
  }

  return app.request('/api/codes', { method: 'POST', body: form }, env())
}

const create = async (fields: Fields = {}) => {
  const response = await send(fields)

  expect(response.status).toBe(201)

  return (await response.json()) as CreateCodeResponse
}

const failure = async (response: Response) => (await response.json()) as ApiErrorBody

const get = (path: string, headers: Record<string, string> = {}) => app.request(path, { headers }, env())

const storedPhotos = async () => (await proxy.env.PHOTOS.list()).objects.length

beforeAll(async () => {
  proxy = await openTestEnv()
  db = createDb(proxy.env.DB)
  app = createApp()
}, 60_000)

afterAll(async () => {
  await proxy.dispose()
})

beforeEach(() => {
  allowed = true
  reportAllowed = true

  for (const method of ['log', 'warn', 'error'] as const) vi.spyOn(console, method).mockImplementation(() => undefined)

  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json({ success: true })),
  )
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('POST /api/codes', () => {
  it('creates a code and answers with the id, the token and when it expires', async () => {
    const created = await create({ message: '  feliz aniversário  ' })

    expect(created.id).toMatch(/^[a-z2-9]{10}$/)
    expect(created.token.length).toBeGreaterThanOrEqual(43)

    const months = new Date(created.expiresAt).getUTCFullYear() * 12 + new Date(created.expiresAt).getUTCMonth()
    const now = new Date().getUTCFullYear() * 12 + new Date().getUTCMonth()

    expect(months - now).toBe(12)

    const [row] = await db.select().from(codes).where(eq(codes.id, created.id))

    expect(row?.message).toBe('feliz aniversário')
    expect(row?.destination).toBe('photo')
  })

  it('saves only the hash of the token', async () => {
    const created = await create()
    const [row] = await db.select().from(codes).where(eq(codes.id, created.id))

    expect(row?.tokenHash).toBe(await hashToken(created.token))
    expect(JSON.stringify(row)).not.toContain(created.token)
  })

  it('does not let the answer be stored, since it carries the token', async () => {
    const response = await send()

    expect(response.headers.get('cache-control')).toBe('no-store')
  })

  it('stores the photo in the bucket without the camera data', async () => {
    const created = await create()
    const [row] = await db.select().from(codes).where(eq(codes.id, created.id))
    const stored = await proxy.env.PHOTOS.get(row?.photoKey ?? '')
    const content = new Uint8Array((await stored?.arrayBuffer()) ?? new ArrayBuffer(0))

    expect(stored?.httpMetadata?.contentType).toBe('image/jpeg')
    expect(String.fromCharCode(...content)).not.toContain('GPSLatitude')
    expect(content.length).toBeLessThan(jpeg.length)
  })

  it('keeps the link when the code opens a link', async () => {
    const created = await create({ destination: 'link', link: 'https://example.com/ola' })
    const [row] = await db.select().from(codes).where(eq(codes.id, created.id))

    expect(row?.destination).toBe('link')
    expect(row?.link).toBe('https://example.com/ola')
  })

  it('forgets the link when the code opens the photo', async () => {
    const created = await create({ destination: 'photo', link: 'https://example.com/ola' })
    const [row] = await db.select().from(codes).where(eq(codes.id, created.id))

    expect(row?.link).toBeNull()
  })

  it.each([
    ['javascript:alert(1)', 'a script link'],
    ['ftp://example.com/file', 'an ftp link'],
    ['not a link', 'text that is not a link'],
    ['', 'no link'],
  ])('refuses %s as the link (%s)', async link => {
    const response = await send({ destination: 'link', link })

    expect(response.status).toBe(400)
    expect((await failure(response)).error.code).toBe('invalid_input')
  })

  it('refuses a destination that does not exist', async () => {
    expect((await send({ destination: 'video' })).status).toBe(400)
  })

  it('refuses a message that is too long', async () => {
    const response = await send({ message: 'a'.repeat(MAX_MESSAGE + 1) })

    expect(response.status).toBe(400)
  })

  it('answers with the request id so a problem can be found in the logs', async () => {
    const response = await send({ destination: 'video' })

    expect((await failure(response)).error.requestId).toBe(response.headers.get('x-request-id'))
  })

  describe('bad files', () => {
    it('refuses a request without a photo', async () => {
      const response = await send({}, null)

      expect(response.status).toBe(400)
      expect((await failure(response)).error.code).toBe('missing_photo')
    })

    it('refuses an empty photo', async () => {
      expect((await send({}, new Uint8Array())).status).toBe(400)
    })

    it('refuses a file that only says it is a jpeg', async () => {
      const before = await storedPhotos()
      const response = await send({}, text('<svg onload="alert(1)"></svg>'), 'image/jpeg')

      expect(response.status).toBe(415)
      expect((await failure(response)).error.code).toBe('unsupported_photo')
      expect(await storedPhotos()).toBe(before)
    })

    it('refuses a photo that is cut in the middle', async () => {
      const response = await send({}, jpeg.subarray(0, 12))

      expect(response.status).toBe(415)
      expect((await failure(response)).error.code).toBe('broken_photo')
    })

    it('refuses a photo over the limit and stores nothing', async () => {
      const before = await storedPhotos()
      const big = new Uint8Array(MAX_PHOTO_BYTES + 1)
      big.set(jpeg)

      const response = await send({}, big)

      expect(response.status).toBe(413)
      expect(await storedPhotos()).toBe(before)
    })

    it('refuses by the declared size before reading the body', async () => {
      const response = await app.request(
        '/api/codes',
        { method: 'POST', headers: { 'content-length': String(MAX_PHOTO_BYTES * 10) }, body: new FormData() },
        env(),
      )

      expect(response.status).toBe(413)
    })

    it('refuses a body that is not a form', async () => {
      const response = await app.request(
        '/api/codes',
        { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' },
        env(),
      )

      expect(response.status).toBe(400)
    })
  })

  describe('abuse', () => {
    it('refuses a request without the challenge answer', async () => {
      const response = await send({ 'cf-turnstile-response': null })

      expect(response.status).toBe(400)
      expect((await failure(response)).error.code).toBe('missing_challenge')
    })

    it('asks Cloudflare with the secret and the answer, and nothing about the visitor', async () => {
      await send({ 'cf-turnstile-response': 'token-from-the-page' })

      const [url, init] = vi.mocked(fetch).mock.calls[0] ?? []
      const sent = init?.body as URLSearchParams

      expect(String(url)).toContain('challenges.cloudflare.com')
      expect([...sent.keys()].sort()).toEqual(['response', 'secret'])
      expect(sent.get('response')).toBe('token-from-the-page')
    })

    it('refuses when the challenge fails and stores nothing', async () => {
      const before = await storedPhotos()
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => Response.json({ success: false })),
      )

      const response = await send()

      expect(response.status).toBe(403)
      expect(await storedPhotos()).toBe(before)
    })

    it('refuses when it cannot reach Cloudflare, instead of letting everything in', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => {
          throw new Error('offline')
        }),
      )

      const response = await send()

      expect(response.status).toBe(503)
      expect((await failure(response)).error.code).toBe('challenge_unavailable')
    })

    it('refuses an answer from Cloudflare that does not make sense', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => Response.json({ ok: 'yes' })),
      )

      expect((await send()).status).toBe(403)
    })

    it('answers 429 when the limit is over, before looking at the photo', async () => {
      allowed = false

      const response = await send()

      expect(response.status).toBe(429)
      expect(response.headers.get('retry-after')).toBe('60')
      expect(fetch).not.toHaveBeenCalled()
    })
  })
})

describe('GET /api/codes/:id', () => {
  it('shows what the person sees after scanning, and nothing else', async () => {
    const created = await create({ destination: 'link', link: 'https://example.com/ola', message: 'oi' })
    const response = await get(`/api/codes/${created.id}`)
    const view = (await response.json()) as CodeView

    expect(response.status).toBe(200)
    expect(view).toEqual({ id: created.id, destination: 'link', link: 'https://example.com/ola', message: 'oi' })
  })

  it('does not show the link while the code opens the photo', async () => {
    const created = await create({ destination: 'photo' })
    const view = (await (await get(`/api/codes/${created.id}`)).json()) as CodeView

    expect(view.link).toBeNull()
  })

  it('never shows the token hash or the storage key', async () => {
    const created = await create()
    const body = await (await get(`/api/codes/${created.id}`)).text()

    expect(body).not.toContain('tokenHash')
    expect(body).not.toContain('photoKey')
    expect(body).not.toContain('photos/')
  })

  it('answers 404 for a code that does not exist', async () => {
    const response = await get('/api/codes/zzzzzzzzzz')

    expect(response.status).toBe(404)
    expect((await failure(response)).error.code).toBe('not_found')
  })

  it('answers 404 for a deleted code', async () => {
    const created = await create()
    await db.update(codes).set({ deletedAt: new Date() }).where(eq(codes.id, created.id))

    expect((await get(`/api/codes/${created.id}`)).status).toBe(404)
    expect((await get(`/api/codes/${created.id}/photo`)).status).toBe(404)
  })

  it('answers 404 for a code that expired', async () => {
    const created = await create()
    await db
      .update(codes)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(codes.id, created.id))

    expect((await get(`/api/codes/${created.id}`)).status).toBe(404)
  })
})

describe('GET /api/codes/:id/photo', () => {
  it('sends the stored photo with its type', async () => {
    const created = await create()
    const response = await get(`/api/codes/${created.id}/photo`)
    const content = new Uint8Array(await response.arrayBuffer())

    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe('image/jpeg')
    expect([...content.subarray(0, 3)]).toEqual([0xff, 0xd8, 0xff])
  })

  it('answers 404 when the file is not in the bucket anymore', async () => {
    const created = await create()
    const [row] = await db.select().from(codes).where(eq(codes.id, created.id))
    await proxy.env.PHOTOS.delete(row?.photoKey ?? '')

    expect((await get(`/api/codes/${created.id}/photo`)).status).toBe(404)
  })
})

describe('GET /api/codes/:id/panel', () => {
  const bearer = (token: string) => ({ authorization: `Bearer ${token}` })

  it('opens with the token that came with the code', async () => {
    const created = await create({ message: 'oi' })
    const response = await get(`/api/codes/${created.id}/panel`, bearer(created.token))
    const panel = (await response.json()) as PanelView

    expect(response.status).toBe(200)
    expect(panel.id).toBe(created.id)
    expect(panel.message).toBe('oi')
    expect(panel.expiresAt).toBe(created.expiresAt)
    expect(response.headers.get('cache-control')).toBe('no-store')
  })

  describe('reads', () => {
    const daysAgo = (count: number) => new Date(Date.now() - count * 24 * 60 * 60 * 1000)
    const day = (date: Date) => date.toISOString().slice(0, 10)

    const panelOf = async (created: CreateCodeResponse) =>
      (await (await get(`/api/codes/${created.id}/panel`, bearer(created.token))).json()) as PanelView

    it('starts with no reads and seven empty days', async () => {
      const { reads: stats } = await panelOf(await create())

      expect(stats.total).toBe(0)
      expect(stats.lastAt).toBeNull()
      expect(stats.days).toHaveLength(7)
      expect(stats.days.every(entry => entry.total === 0)).toBe(true)
      expect(stats.days.at(-1)?.day).toBe(day(new Date()))
    })

    it('adds up everything, but only lists the last seven days', async () => {
      const created = await create()
      const latest = daysAgo(2)

      await db.insert(reads).values([
        { codeId: created.id, day: day(new Date()), total: 3, lastAt: new Date() },
        { codeId: created.id, day: day(latest), total: 2, lastAt: latest },
        { codeId: created.id, day: day(daysAgo(10)), total: 5, lastAt: daysAgo(10) },
      ])

      const { reads: stats } = await panelOf(created)

      expect(stats.total).toBe(10)
      expect(new Date(stats.lastAt ?? '').getTime()).toBeGreaterThan(latest.getTime())
      expect(stats.days.map(entry => entry.total)).toEqual([0, 0, 0, 0, 2, 0, 3])
    })
  })

  it('refuses a request without the token', async () => {
    const created = await create()
    const response = await get(`/api/codes/${created.id}/panel`)

    expect(response.status).toBe(401)
    expect((await failure(response)).error.code).toBe('missing_token')
  })

  it('refuses a header that is not a bearer token', async () => {
    const created = await create()
    const response = await get(`/api/codes/${created.id}/panel`, { authorization: `Basic ${created.token}` })

    expect(response.status).toBe(401)
  })

  it('refuses a wrong token', async () => {
    const created = await create()
    const response = await get(`/api/codes/${created.id}/panel`, bearer('wrong'))

    expect(response.status).toBe(401)
    expect((await failure(response)).error.code).toBe('invalid_token')
  })

  it('refuses the token of another code', async () => {
    const first = await create()
    const second = await create()

    expect((await get(`/api/codes/${first.id}/panel`, bearer(second.token))).status).toBe(401)
  })

  it('does not take the token from the url', async () => {
    const created = await create()
    const response = await get(`/api/codes/${created.id}/panel?token=${created.token}`)

    expect(response.status).toBe(401)
  })

  it('answers 404 for a deleted code even with the right token', async () => {
    const created = await create()
    await db.update(codes).set({ deletedAt: new Date() }).where(eq(codes.id, created.id))

    expect((await get(`/api/codes/${created.id}/panel`, bearer(created.token))).status).toBe(404)
  })
})

describe('POST /api/codes/:id/reports', () => {
  const report = (id: string, body: unknown) =>
    app.request(
      `/api/codes/${id}/reports`,
      { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) },
      env(),
    )

  const reportsOf = (id: string) => db.select().from(reports).where(eq(reports.codeId, id))

  it('saves the report with its reason and text', async () => {
    const created = await create()
    const response = await report(created.id, { reason: 'scam', detail: '  pede dinheiro  ' })

    expect(response.status).toBe(201)

    const [saved] = await reportsOf(created.id)

    expect(saved?.reason).toBe('scam')
    expect(saved?.detail).toBe('pede dinheiro')
  })

  it('does not need the text', async () => {
    const created = await create()

    expect((await report(created.id, { reason: 'rights', detail: '' })).status).toBe(201)
    expect((await reportsOf(created.id))[0]?.detail).toBeNull()
  })

  it('refuses a reason that does not exist or is missing', async () => {
    const created = await create()

    expect((await report(created.id, { reason: 'boredom' })).status).toBe(400)
    expect((await report(created.id, {})).status).toBe(400)
    expect(await reportsOf(created.id)).toHaveLength(0)
  })

  it('refuses a text that is too long', async () => {
    const created = await create()

    expect((await report(created.id, { reason: 'scam', detail: 'a'.repeat(MAX_REPORT_DETAIL + 1) })).status).toBe(400)
  })

  it('refuses a body that is not json', async () => {
    const created = await create()
    const response = await app.request(`/api/codes/${created.id}/reports`, { method: 'POST', body: 'oi' }, env())

    expect(response.status).toBe(400)
  })

  it('answers 404 for a code that does not exist', async () => {
    expect((await report('zzzzzzzzzz', { reason: 'scam' })).status).toBe(404)
  })

  it('answers 429 when the limit is over, and saves nothing', async () => {
    const created = await create()
    reportAllowed = false

    const response = await report(created.id, { reason: 'scam' })

    expect(response.status).toBe(429)
    expect(await reportsOf(created.id)).toHaveLength(0)
  })

  it('does not share the limit with the creation of codes', async () => {
    const created = await create()
    allowed = false

    expect((await report(created.id, { reason: 'scam' })).status).toBe(201)
  })
})

describe('PUT /api/codes/:id', () => {
  const change = (id: string, body: unknown, token?: string) =>
    app.request(
      `/api/codes/${id}`,
      {
        method: 'PUT',
        headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
        body: typeof body === 'string' ? body : JSON.stringify(body),
      },
      env(),
    )

  const rowOf = async (id: string) => (await db.select().from(codes).where(eq(codes.id, id)))[0]

  it('changes the destination and the message, and answers with the new panel', async () => {
    const created = await create({ message: 'antes' })
    const response = await change(
      created.id,
      { destination: 'link', link: 'https://example.com/novo', message: 'depois' },
      created.token,
    )
    const panel = (await response.json()) as PanelView

    expect(response.status).toBe(200)
    expect(panel).toMatchObject({ destination: 'link', link: 'https://example.com/novo', message: 'depois' })

    const view = (await (await get(`/api/codes/${created.id}`)).json()) as CodeView

    expect(view).toEqual({ id: created.id, destination: 'link', link: 'https://example.com/novo', message: 'depois' })
  })

  it('forgets the link when it goes back to the photo, and clears an empty message', async () => {
    const created = await create({ destination: 'link', link: 'https://example.com', message: 'oi' })

    await change(created.id, { destination: 'photo', link: 'https://example.com', message: '' }, created.token)

    expect(await rowOf(created.id)).toMatchObject({ destination: 'photo', link: null, message: null })
  })

  it('keeps the photo and the token', async () => {
    const created = await create()
    const before = await rowOf(created.id)

    await change(created.id, { destination: 'photo', message: 'novo' }, created.token)

    const after = await rowOf(created.id)

    expect(after?.photoKey).toBe(before?.photoKey)
    expect(after?.tokenHash).toBe(before?.tokenHash)
  })

  it.each([
    [{ destination: 'link', link: 'javascript:alert(1)' }],
    [{ destination: 'link' }],
    [{ destination: 'video' }],
    [{ destination: 'photo', message: 'a'.repeat(MAX_MESSAGE + 1) }],
  ])('refuses %j and keeps what was saved', async body => {
    const created = await create({ message: 'antes' })
    const response = await change(created.id, body, created.token)

    expect(response.status).toBe(400)
    expect((await rowOf(created.id))?.message).toBe('antes')
  })

  it('refuses a body that is not json', async () => {
    const created = await create()
    const response = await change(created.id, 'oi', created.token)

    expect(response.status).toBe(400)
    expect((await failure(response)).error.code).toBe('invalid_form')
  })

  it('needs the right token', async () => {
    const created = await create({ message: 'antes' })
    const other = await create()

    expect((await change(created.id, { message: 'x' })).status).toBe(401)
    expect((await change(created.id, { message: 'x' }, 'wrong')).status).toBe(401)
    expect((await change(created.id, { message: 'x' }, other.token)).status).toBe(401)
    expect((await rowOf(created.id))?.message).toBe('antes')
  })

  it('answers 404 for a deleted code', async () => {
    const created = await create()
    await db.update(codes).set({ deletedAt: new Date() }).where(eq(codes.id, created.id))

    expect((await change(created.id, { message: 'x' }, created.token)).status).toBe(404)
  })
})

describe('DELETE /api/codes/:id', () => {
  const remove = (id: string, token?: string) =>
    app.request(
      `/api/codes/${id}`,
      { method: 'DELETE', headers: token ? { authorization: `Bearer ${token}` } : {} },
      env(),
    )

  const rowOf = async (id: string) => (await db.select().from(codes).where(eq(codes.id, id)))[0]

  it('deletes the photo from the bucket and wipes what the person sent', async () => {
    const created = await create({ destination: 'link', link: 'https://example.com', message: 'oi' })
    const key = (await rowOf(created.id))?.photoKey ?? ''

    const response = await remove(created.id, created.token)
    const row = await rowOf(created.id)

    expect(response.status).toBe(200)
    expect(await proxy.env.PHOTOS.get(key)).toBeNull()
    expect(row).toMatchObject({ photoKey: null, link: null, message: null })
    expect(row?.deletedAt).toBeInstanceOf(Date)
  })

  it('makes the code, the photo and the panel answer 404', async () => {
    const created = await create()
    await remove(created.id, created.token)

    expect((await get(`/api/codes/${created.id}`)).status).toBe(404)
    expect((await get(`/api/codes/${created.id}/photo`)).status).toBe(404)
    expect((await get(`/api/codes/${created.id}/panel`, { authorization: `Bearer ${created.token}` })).status).toBe(404)
  })

  it('keeps the reports of a deleted code', async () => {
    const created = await create()
    await app.request(
      `/api/codes/${created.id}/reports`,
      { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ reason: 'scam' }) },
      env(),
    )

    await remove(created.id, created.token)

    expect(await db.select().from(reports).where(eq(reports.codeId, created.id))).toHaveLength(1)
  })

  it('needs the right token and leaves everything when it is wrong', async () => {
    const created = await create({ message: 'oi' })
    const key = (await rowOf(created.id))?.photoKey ?? ''

    expect((await remove(created.id)).status).toBe(401)
    expect((await remove(created.id, 'wrong')).status).toBe(401)
    expect(await proxy.env.PHOTOS.get(key)).not.toBeNull()
    expect((await rowOf(created.id))?.message).toBe('oi')
  })

  it('cannot be done twice', async () => {
    const created = await create()
    await remove(created.id, created.token)

    expect((await remove(created.id, created.token)).status).toBe(404)
  })

  it('keeps the row when the bucket fails, so the person can try again', async () => {
    const created = await create({ message: 'oi' })
    const failing = { ...env(), PHOTOS: { delete: async () => Promise.reject(new Error('r2 is down')) } }

    const response = await app.request(
      `/api/codes/${created.id}`,
      { method: 'DELETE', headers: { authorization: `Bearer ${created.token}` } },
      failing as unknown as Env,
    )

    expect(response.status).toBe(500)
    expect((await rowOf(created.id))?.deletedAt).toBeNull()
    expect((await rowOf(created.id))?.message).toBe('oi')
  })
})
