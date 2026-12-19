import { Hono } from 'hono'
import type { AppEnv } from '../app'
import { AppError } from '../errors'
import { describeError, log } from '../log'

export const health = new Hono<AppEnv>().get('/', async c => {
  try {
    await c.env.DB.prepare('select 1').first()
  } catch (error) {
    log('error', 'database_check_failed', { requestId: c.get('requestId'), ...describeError(error) })
    throw new AppError(503, 'unavailable', 'O banco de dados não respondeu.')
  }

  return c.json({ status: 'ok' })
})
