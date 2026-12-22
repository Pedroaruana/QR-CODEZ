import type { PlatformProxy } from 'wrangler'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createApp } from '../app'
import { createDb, type Db } from '../db'
import { codes } from '../db/schema'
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
