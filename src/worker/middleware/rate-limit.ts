import { createMiddleware } from 'hono/factory'
import type { AppEnv } from '../app'
import { AppError } from '../errors'

// the address is only the key of the counter, it is not saved or logged by us
export const limitBy = (limiter: 'CREATE_LIMITER' | 'REPORT_LIMITER') =>
  createMiddleware<AppEnv>(async (c, next) => {
    const key = c.req.header('cf-connecting-ip') ?? 'unknown'
    const { success } = await c.env[limiter].limit({ key })

    if (!success) {
      c.header('retry-after', '60')
      throw new AppError(429, 'rate_limited', 'Muitos pedidos seguidos. Espere um minuto e tente de novo.')
    }

    await next()
  })
