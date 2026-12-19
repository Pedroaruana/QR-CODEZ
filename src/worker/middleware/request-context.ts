import { createMiddleware } from 'hono/factory'
import type { AppEnv } from '../app'
import { log } from '../log'

// the path is logged without the query string, which can carry things that should not be kept
export const requestContext = createMiddleware<AppEnv>(async (c, next) => {
  const requestId = crypto.randomUUID()
  const startedAt = Date.now()

  c.set('requestId', requestId)
  c.header('x-request-id', requestId)

  await next()

  const status = c.res.status

  log(status >= 500 ? 'error' : 'info', 'request', {
    requestId,
    method: c.req.method,
    path: new URL(c.req.url).pathname,
    status,
    ms: Date.now() - startedAt,
  })
})
