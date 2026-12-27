import { eq } from 'drizzle-orm'
import type { PlatformProxy } from 'wrangler'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { createApp } from '../app'
import { createDb, type Db } from '../db'
import { codes, reads } from '../db/schema'
import { openTestEnv } from '../db/test-env'

const SITE = '<html>the site</html>'

let proxy: PlatformProxy<Env>
let db: Db

const env = () =>
  ({
    ...proxy.env,
    ASSETS: { fetch: async () => new Response(SITE, { headers: { 'content-type': 'text/html' } }) },
  }) as unknown as Env

const open = (path: string, method = 'GET') => createApp().request(path, { method, redirect: 'manual' }, env())

const insert = (id: string, values: Partial<typeof codes.$inferInsert> = {}) =>
  db.insert(codes).values({
    id,
    tokenHash: 'hash',
    link: null,
    createdAt: new Date(),
    expiresAt: new Date(Date.now() + 60_000),
    ...values,
  })

beforeAll(async () => {
  proxy = await openTestEnv()
  db = createDb(proxy.env.DB)
}, 60_000)

afterAll(async () => {
  await proxy.dispose()
})

describe('GET /f/:id', () => {
  it('sends the person to the link when the code opens a link', async () => {
    await insert('linkcode01', { destination: 'link', link: 'https://example.com/destino' })
    const response = await open('/f/linkcode01')

    expect(response.status).toBe(302)
    expect(response.headers.get('location')).toBe('https://example.com/destino')
    expect(response.headers.get('cache-control')).toBe('no-store')
  })

  it('shows the site when the code opens the photo', async () => {
    await insert('photocode1', { destination: 'photo' })
    const response = await open('/f/photocode1')

    expect(response.status).toBe(200)
    expect(await response.text()).toBe(SITE)
  })

  it('shows the site for a code that does not exist, so the page can say so', async () => {
    expect(await (await open('/f/nothinghere')).text()).toBe(SITE)
  })

  it('does not redirect when the saved link is not http or https', async () => {
    await insert('badlink001', { destination: 'link', link: 'javascript:alert(1)' })
    const response = await open('/f/badlink001')

    expect(response.status).toBe(200)
    expect(response.headers.get('location')).toBeNull()
  })

  it('does not redirect for a deleted or expired code', async () => {
    await insert('deleted001', { destination: 'link', link: 'https://example.com', deletedAt: new Date() })
    await insert('expired001', {
      destination: 'link',
      link: 'https://example.com',
      expiresAt: new Date(Date.now() - 1),
    })

    expect((await open('/f/deleted001')).status).toBe(200)
    expect((await open('/f/expired001')).status).toBe(200)
  })

  it('leaves the pages under it to the site', async () => {
    const response = await open('/f/photocode1/denunciar')

    expect(await response.text()).toBe(SITE)
  })
})

describe('counting reads', () => {
  const totalOf = async (id: string) =>
    (await db.select().from(reads).where(eq(reads.codeId, id))).reduce((sum, row) => sum + row.total, 0)

  it('adds one read for each open of a photo code', async () => {
    await insert('countphoto')
    await open('/f/countphoto')
    await open('/f/countphoto')

    expect(await totalOf('countphoto')).toBe(2)
  })

  it('counts a link code before sending the person away', async () => {
    await insert('countlink1', { destination: 'link', link: 'https://example.com' })
    await open('/f/countlink1')

    expect(await totalOf('countlink1')).toBe(1)
  })

  it('keeps one row per day and saves nothing about the visitor', async () => {
    await insert('countday01')
    await open('/f/countday01')
    await open('/f/countday01')

    const rows = await db.select().from(reads).where(eq(reads.codeId, 'countday01'))

    expect(rows).toHaveLength(1)
    expect(rows[0]?.day).toBe(new Date().toISOString().slice(0, 10))
    expect(Object.keys(rows[0] ?? {}).sort()).toEqual(['codeId', 'day', 'lastAt', 'total'])
  })

  it('does not count a code that does not exist, or was deleted', async () => {
    await insert('countgone1', { deletedAt: new Date() })
    await open('/f/countgone1')
    await open('/f/nobodyhere1')

    expect(await totalOf('countgone1')).toBe(0)
    expect(await totalOf('nobodyhere1')).toBe(0)
  })

  it('does not count a HEAD request, like a link preview checking the page', async () => {
    await insert('counthead1')
    await open('/f/counthead1', 'HEAD')

    expect(await totalOf('counthead1')).toBe(0)
  })

  it('still shows the photo when the count fails', async () => {
    await insert('countfail1')
    const broken = {
      ...env(),
      DB: {
        ...proxy.env.DB,
        prepare: (query: string) =>
          proxy.env.DB.prepare(query.includes('"reads"') ? 'select boom from nowhere' : query),
      },
    }
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const response = await createApp().request('/f/countfail1', {}, broken as unknown as Env)

    expect(response.status).toBe(200)
    expect(String(logged.mock.calls[0]?.[0])).toContain('count_read_failed')
    logged.mockRestore()
  })
})

describe('search engines', () => {
  it('are told not to list the photo pages, nor what is under them', async () => {
    await insert('noindex001')

    for (const path of ['/f/noindex001', '/f/noindex001/denunciar', '/f/nothinghere']) {
      expect((await open(path)).headers.get('x-robots-tag')).toBe('noindex')
    }
  })
})
