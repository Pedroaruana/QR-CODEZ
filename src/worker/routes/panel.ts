import { eq } from 'drizzle-orm'
import { Hono } from 'hono'
import type { PanelView } from '../../shared/api'
import type { AppEnv } from '../app'
import { createDb, type Db } from '../db'
import { codes } from '../db/schema'
import { eraseCodes } from '../lib/erase-codes'
import { codeFields } from '../lib/code-fields'
import { log } from '../log'
import { requireOwner } from '../lib/panel-access'
import { readStats } from '../lib/read-stats'
import { readJson, validate } from '../lib/validate'

export const panelRoutes = new Hono<AppEnv>()

const panelView = async (db: Db, code: typeof codes.$inferSelect): Promise<PanelView> => ({
  id: code.id,
  destination: code.destination,
  link: code.link,
  message: code.message,
  createdAt: code.createdAt.toISOString(),
  expiresAt: code.expiresAt.toISOString(),
  reads: await readStats(db, code.id),
})

panelRoutes.get('/:id/panel', async c => {
  const db = createDb(c.env.DB)
  const code = await requireOwner(db, c.req.param('id'), c.req.header('authorization'))

  c.header('cache-control', 'no-store')

  return c.json(await panelView(db, code))
})

// the printed code only holds the address, so this is all that can change after printing
panelRoutes.put('/:id', async c => {
  const db = createDb(c.env.DB)
  const code = await requireOwner(db, c.req.param('id'), c.req.header('authorization'))
  const { destination, link, message } = validate(codeFields, await readJson(c))

  const [updated] = await db
    .update(codes)
    .set({ destination, link: destination === 'link' ? link : null, message: message ?? null })
    .where(eq(codes.id, code.id))
    .returning()

  c.header('cache-control', 'no-store')

  return c.json(await panelView(db, updated ?? code))
})

panelRoutes.delete('/:id', async c => {
  const code = await requireOwner(createDb(c.env.DB), c.req.param('id'), c.req.header('authorization'))

  await eraseCodes(c.env, [code])
  log('info', 'code_deleted', { requestId: c.get('requestId'), codeId: code.id })

  return c.json({ status: 'deleted' })
})
