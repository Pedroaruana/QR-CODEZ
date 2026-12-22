import { sql } from 'drizzle-orm'
import type { Db } from '../db'
import { reads } from '../db/schema'

// only the code and the day are saved, nothing about who opened it
// shortcut: the day follows UTC, so a read after 21h in Brazil counts for the next day, change it if the panel needs local days
export const countRead = (db: Db, codeId: string, now = new Date()) =>
  db
    .insert(reads)
    .values({ codeId, day: now.toISOString().slice(0, 10), total: 1, lastAt: now })
    .onConflictDoUpdate({
      target: [reads.codeId, reads.day],
      set: { total: sql`${reads.total} + 1`, lastAt: now },
    })
