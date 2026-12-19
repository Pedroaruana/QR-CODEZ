import { Hono } from 'hono'
import type { AppEnv } from '../app'
import { AppError } from '../errors'

export const health = new Hono<AppEnv>().get('/', async c => {
  try {
    await c.env.DB.prepare('select 1').first()
  } catch (error) {
    console.error('database check failed', error)
    throw new AppError(503, 'unavailable', 'O banco de dados não respondeu.')
  }

  return c.json({ status: 'ok' })
})
