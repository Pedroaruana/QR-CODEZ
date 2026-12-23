import { inArray } from 'drizzle-orm'
import { createDb } from '../db'
import { codes } from '../db/schema'

type Erasable = { id: string; photoKey: string | null }

// the row stays, so a reported code cannot vanish before someone looks at it, but nothing the person sent stays
// the file goes first: if that fails the row is untouched and the person can try again
export const eraseCodes = async (env: Pick<Env, 'DB' | 'PHOTOS'>, items: Erasable[], now = new Date()) => {
  if (items.length === 0) return

  const keys = items.flatMap(item => (item.photoKey ? [item.photoKey] : []))

  if (keys.length > 0) await env.PHOTOS.delete(keys)

  await createDb(env.DB)
    .update(codes)
    .set({ deletedAt: now, photoKey: null, link: null, message: null })
    .where(
      inArray(
        codes.id,
        items.map(item => item.id),
      ),
    )
}
