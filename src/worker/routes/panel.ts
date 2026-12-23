import { Hono } from 'hono'
import type { PanelView } from '../../shared/api'
import type { AppEnv } from '../app'
import { createDb } from '../db'
import { requireOwner } from '../lib/panel-access'
import { readStats } from '../lib/read-stats'

export const panelRoutes = new Hono<AppEnv>()

panelRoutes.get('/:id/panel', async c => {
  const db = createDb(c.env.DB)
  const code = await requireOwner(db, c.req.param('id'), c.req.header('authorization'))

  const view: PanelView = {
    id: code.id,
    destination: code.destination,
    link: code.link,
    message: code.message,
    createdAt: code.createdAt.toISOString(),
    expiresAt: code.expiresAt.toISOString(),
    reads: await readStats(db, code.id),
  }

  c.header('cache-control', 'no-store')

  return c.json(view)
})
