import { Hono } from 'hono'
import { HTTPException } from 'hono/http-exception'
import type { ApiErrorBody } from '../shared/api'
import { AppError } from './errors'
import { health } from './routes/health'

export type AppEnv = {
  Bindings: Env
}

const body = (code: string, message: string): ApiErrorBody => ({ error: { code, message } })

export const createApp = () => {
  const app = new Hono<AppEnv>()

  app.route('/api/health', health)

  app.notFound(c => c.json(body('not_found', 'Não encontramos o que você procura.'), 404))

  app.onError((error, c) => {
    if (error instanceof AppError) return c.json(body(error.code, error.message), error.status)
    if (error instanceof HTTPException) return c.json(body('bad_request', error.message), error.status)

    console.error('unexpected error', error)

    return c.json(body('internal', 'Algo deu errado do nosso lado. Tente de novo em instantes.'), 500)
  })

  return app
}
