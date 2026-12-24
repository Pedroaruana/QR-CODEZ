import { eq } from 'drizzle-orm'
import type { PlatformProxy } from 'wrangler'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { createDb, type Db } from '../db'
import { codes } from '../db/schema'
import { openTestEnv } from '../db/test-env'
import { deleteExpired } from './delete-expired'

const NOW = new Date('2026-12-23T12:00:00Z')
const DAY = 24 * 60 * 60 * 1000

let proxy: PlatformProxy<Env>
let db: Db

const insert = async (id: string, expiresAt: Date) => {
  const photoKey = `photos/${id}.jpg`

  await proxy.env.PHOTOS.put(photoKey, new Uint8Array([1, 2, 3]))
  await db
    .insert(codes)
    .values({ id, tokenHash: 'hash', link: 'https://example.com', message: 'oi', photoKey, createdAt: NOW, expiresAt })

  return photoKey
}

const rowOf = async (id: string) => (await db.select().from(codes).where(eq(codes.id, id)))[0]

beforeAll(async () => {
  proxy = await openTestEnv()
  db = createDb(proxy.env.DB)
  vi.spyOn(console, 'log').mockImplementation(() => undefined)
}, 60_000)

afterAll(async () => {
  await proxy.dispose()
})

describe('deleteExpired', () => {
  it('erases the photo and the content of codes past their date', async () => {
    const key = await insert('old0000001', new Date(NOW.getTime() - DAY))

    await deleteExpired(proxy.env, NOW)

    expect(await proxy.env.PHOTOS.get(key)).toBeNull()
    expect(await rowOf('old0000001')).toMatchObject({ photoKey: null, link: null, message: null, deletedAt: NOW })
  })

  it('leaves the codes that are still valid', async () => {
    const key = await insert('new0000001', new Date(NOW.getTime() + DAY))

    await deleteExpired(proxy.env, NOW)

    expect(await proxy.env.PHOTOS.get(key)).not.toBeNull()
    expect((await rowOf('new0000001'))?.deletedAt).toBeNull()
  })

  it('does nothing the second time, and does not move the deletion date', async () => {
    await insert('old0000002', new Date(NOW.getTime() - DAY))
    await deleteExpired(proxy.env, NOW)

    expect(await deleteExpired(proxy.env, new Date(NOW.getTime() + DAY / 2))).toBe(0)
    expect((await rowOf('old0000002'))?.deletedAt).toEqual(NOW)
  })

  it('goes through more codes than fit in one group', async () => {
    const ids = Array.from({ length: 120 }, (_, index) => `bulk${String(index).padStart(6, '0')}`)

    for (const id of ids) await insert(id, new Date(NOW.getTime() - DAY))

    expect(await deleteExpired(proxy.env, NOW)).toBe(120)
    expect((await rowOf(ids[119] ?? ''))?.photoKey).toBeNull()
    // 120 inserts take about 3s alone and pass the default 5s when every test file runs at once
  }, 30_000)
})
