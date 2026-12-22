import { and, eq, gt, isNull } from 'drizzle-orm'
import type { Db } from '../db'
import { codes } from '../db/schema'
import { AppError } from '../errors'

export const getActiveCode = async (db: Db, id: string, now = new Date()) => {
  const [code] = await db
    .select()
    .from(codes)
    .where(and(eq(codes.id, id), isNull(codes.deletedAt), gt(codes.expiresAt, now)))
    .limit(1)

  return code
}

// a deleted or expired code answers the same as one that never existed
export const findActiveCode = async (db: Db, id: string, now = new Date()) => {
  const code = await getActiveCode(db, id, now)

  if (!code) throw new AppError(404, 'not_found', 'Esse código não existe mais.')

  return code
}
