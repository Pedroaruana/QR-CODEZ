import { eq } from 'drizzle-orm'
import type { ReadStats } from '../../shared/api'
import type { Db } from '../db'
import { reads } from '../db/schema'

const DAY = 24 * 60 * 60 * 1000
const WINDOW = 7

export const readStats = async (db: Db, codeId: string, now = new Date()): Promise<ReadStats> => {
  const rows = await db.select().from(reads).where(eq(reads.codeId, codeId))
  const byDay = new Map(rows.map(row => [row.day, row.total]))

  const days = Array.from({ length: WINDOW }, (_, index) => {
    const day = new Date(now.getTime() - (WINDOW - 1 - index) * DAY).toISOString().slice(0, 10)

    return { day, total: byDay.get(day) ?? 0 }
  })

  const last = rows.reduce<Date | null>((latest, row) => (!latest || row.lastAt > latest ? row.lastAt : latest), null)

  return { total: rows.reduce((sum, row) => sum + row.total, 0), lastAt: last?.toISOString() ?? null, days }
}
