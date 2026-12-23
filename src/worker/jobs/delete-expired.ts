import { and, isNull, lte } from 'drizzle-orm'
import { createDb } from '../db'
import { codes } from '../db/schema'
import { eraseCodes } from '../lib/erase-codes'
import { log } from '../log'

// small groups, because D1 accepts only a few parameters in one query
const BATCH = 50
// shortcut: one run clears up to 2000 codes, anything left goes in the next day's run, raise it if the site grows a lot
const MAX_BATCHES = 40

export const deleteExpired = async (env: Pick<Env, 'DB' | 'PHOTOS'>, now = new Date()) => {
  const db = createDb(env.DB)
  let deleted = 0

  for (let batch = 0; batch < MAX_BATCHES; batch++) {
    const expired = await db
      .select({ id: codes.id, photoKey: codes.photoKey })
      .from(codes)
      .where(and(isNull(codes.deletedAt), lte(codes.expiresAt, now)))
      .limit(BATCH)

    if (expired.length === 0) break

    await eraseCodes(env, expired, now)
    deleted += expired.length
  }

  log('info', 'expired_codes_deleted', { deleted })

  return deleted
}
