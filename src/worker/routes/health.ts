import { Hono } from 'hono'
import type { AppEnv } from '../app'

export const health = new Hono<AppEnv>().get('/', c => c.json({ status: 'ok' }))
