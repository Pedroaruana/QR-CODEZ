import { Hono } from 'hono'
import { isHttpLink } from '../../shared/codes'
import type { AppEnv } from '../app'
import { createDb } from '../db'
import { getActiveCode } from '../lib/find-code'

// this is the address inside the printed code, so the worker answers before the site loads
export const scan = new Hono<AppEnv>()

scan.get('/:id', async c => {
  const code = await getActiveCode(createDb(c.env.DB), c.req.param('id'))

  // 302 and not 301, because the person can change the destination after printing
  if (code?.destination === 'link' && code.link && isHttpLink(code.link)) {
    c.header('cache-control', 'no-store')

    return c.redirect(code.link, 302)
  }

  // a photo, or a code that does not exist: the page itself shows which one
  return c.env.ASSETS.fetch(c.req.raw)
})

// other pages under /f/ (like the report form) belong to the site
scan.get('*', c => c.env.ASSETS.fetch(c.req.raw))
