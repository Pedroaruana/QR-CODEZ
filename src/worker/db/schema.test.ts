import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { and, eq, sql } from 'drizzle-orm'
import { getPlatformProxy, type PlatformProxy } from 'wrangler'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createDb, type Db } from './index'
import { codes, reads, reports } from './schema'

const MIGRATIONS = join(process.cwd(), 'migrations')

const NOW = new Date('2026-12-19T12:00:00Z')
const LATER = new Date('2027-12-19T12:00:00Z')

let proxy: PlatformProxy<Env>
let db: Db

const newCode = (id: string) => ({ id, tokenHash: 'hash', createdAt: NOW, expiresAt: LATER })

beforeAll(async () => {
  proxy = await getPlatformProxy<Env>({ configPath: 'wrangler.jsonc', persist: false })

  const files = readdirSync(MIGRATIONS)
    .filter(name => name.endsWith('.sql'))
    .sort()

  for (const file of files) {
    const statements = readFileSync(join(MIGRATIONS, file), 'utf8').split('--> statement-breakpoint')

    for (const statement of statements) await proxy.env.DB.prepare(statement).run()
  }

  db = createDb(proxy.env.DB)
}, 60_000)

afterAll(async () => {
  await proxy.dispose()
})

describe('codes', () => {
  it('starts as a photo code that was not deleted', async () => {
    await db.insert(codes).values(newCode('aaaa1111'))
    const [code] = await db.select().from(codes).where(eq(codes.id, 'aaaa1111'))

    expect(code?.destination).toBe('photo')
    expect(code?.deletedAt).toBeNull()
    expect(code?.expiresAt).toEqual(LATER)
  })

  it('refuses a destination that does not exist', async () => {
    const insert = proxy.env.DB.prepare(
      "insert into codes (id, token_hash, destination, created_at, expires_at) values ('bbbb2222', 'h', 'video', 1, 2)",
    ).run()

    await expect(insert).rejects.toThrow()
  })
})

describe('reads', () => {
  it('adds up the opens of the same day in one row', async () => {
    await db.insert(codes).values(newCode('cccc3333'))

    for (let i = 0; i < 3; i++) {
      await db
        .insert(reads)
        .values({ codeId: 'cccc3333', day: '2026-12-19', total: 1, lastAt: NOW })
        .onConflictDoUpdate({
          target: [reads.codeId, reads.day],
          set: { total: sql`${reads.total} + 1`, lastAt: NOW },
        })
    }

    const rows = await db.select().from(reads).where(eq(reads.codeId, 'cccc3333'))

    expect(rows).toHaveLength(1)
    expect(rows[0]?.total).toBe(3)
  })

  it('keeps one row per day', async () => {
    await db.insert(reads).values({ codeId: 'cccc3333', day: '2026-12-20', total: 1, lastAt: NOW })
    const rows = await db.select().from(reads).where(eq(reads.codeId, 'cccc3333'))

    expect(rows.map(row => row.day).sort()).toEqual(['2026-12-19', '2026-12-20'])
  })

  it('does not accept a read for a code that does not exist', async () => {
    const insert = db.insert(reads).values({ codeId: 'nao-existe', day: '2026-12-19', total: 1, lastAt: NOW })

    await expect(insert).rejects.toThrow()
  })
})

describe('reports', () => {
  it('stores a report with a known reason', async () => {
    await db.insert(codes).values(newCode('dddd4444'))
    await db.insert(reports).values({ id: 'r1', codeId: 'dddd4444', reason: 'scam', createdAt: NOW })

    const [report] = await db.select().from(reports).where(eq(reports.id, 'r1'))

    expect(report?.reason).toBe('scam')
  })

  it('refuses a reason that does not exist', async () => {
    const insert = proxy.env.DB.prepare(
      "insert into reports (id, code_id, reason, created_at) values ('r2', 'dddd4444', 'boredom', 1)",
    ).run()

    await expect(insert).rejects.toThrow()
  })
})

describe('deleting a code', () => {
  it('takes its reads and reports with it', async () => {
    await db.insert(codes).values(newCode('eeee5555'))
    await db.insert(reads).values({ codeId: 'eeee5555', day: '2026-12-19', total: 2, lastAt: NOW })
    await db.insert(reports).values({ id: 'r3', codeId: 'eeee5555', reason: 'rights', createdAt: NOW })

    await db.delete(codes).where(eq(codes.id, 'eeee5555'))

    expect(await db.select().from(reads).where(eq(reads.codeId, 'eeee5555'))).toHaveLength(0)
    expect(
      await db
        .select()
        .from(reports)
        .where(and(eq(reports.codeId, 'eeee5555'))),
    ).toHaveLength(0)
  })
})
