import { Hono, type Context } from 'hono'
import { HTTPException } from 'hono/http-exception'
import type { ApiErrorBody } from '../shared/api'
import { AppError } from './errors'
import { describeError, log } from './log'
import { requestContext } from './middleware/request-context'
import { codesRoutes } from './routes/codes'
import { health } from './routes/health'
import { panelRoutes } from './routes/panel'
import { scan } from './routes/scan'

export type AppEnv = {
  Bindings: Env
  Variables: {
    requestId: string
  }
}

const body = (c: Context<AppEnv>, code: string, message: string): ApiErrorBody => ({
  error: { code, message, requestId: c.get('requestId') },
})

export const createApp = () => {
  const app = new Hono<AppEnv>()

  app.use(requestContext)
  app.route('/api/health', health)
  app.route('/api/codes', codesRoutes)
  app.route('/api/codes', panelRoutes)
  app.route('/f', scan)

  app.notFound(c => c.json(body(c, 'not_found', 'Não encontramos o que você procura.'), 404))

  app.onError((error, c) => {
    const requestId = c.get('requestId')

    if (error instanceof AppError) {
      log('warn', 'app_error', { requestId, code: error.code, status: error.status })
      return c.json(body(c, error.code, error.message), error.status)
    }

    if (error instanceof HTTPException) {
      log('warn', 'http_error', { requestId, status: error.status })
      return c.json(body(c, 'bad_request', error.message), error.status)
    }

    log('error', 'unexpected_error', { requestId, ...describeError(error) })

    return c.json(body(c, 'internal', 'Algo deu errado do nosso lado. Tente de novo em instantes.'), 500)
  })

  return app
}
