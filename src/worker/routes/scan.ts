import { Hono } from 'hono'
import { isHttpLink } from '../../shared/codes'
import type { AppEnv } from '../app'
import { createDb } from '../db'
import { countRead } from '../lib/count-read'
import { getActiveCode } from '../lib/find-code'
import { describeError, log } from '../log'

// this is the address inside the printed code, so the worker answers before the site loads
export const scan = new Hono<AppEnv>()

// these are people's photos, search engines should not list them
scan.use(async (c, next) => {
  await next()
  c.header('x-robots-tag', 'noindex')
})

scan.get('/:id', async c => {
  const db = createDb(c.env.DB)
  const code = await getActiveCode(db, c.req.param('id'))

  // a failed count must not stop the person from seeing the photo
  if (code && c.req.method === 'GET') {
    await countRead(db, code.id).catch((error: unknown) =>
      log('error', 'count_read_failed', { requestId: c.get('requestId'), codeId: code.id, ...describeError(error) }),
    )
  }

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
