import { z } from 'zod'
import { AppError } from '../errors'
import { describeError, log } from '../log'

const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'

const ask = async (secret: string, token: string) => {
  const response = await fetch(VERIFY_URL, { method: 'POST', body: new URLSearchParams({ secret, response: token }) })

  const answer = z.object({ success: z.boolean() }).safeParse(await response.json())

  return answer.success && answer.data.success
}

// the visitor address is optional for Cloudflare, and we do not want to hand it over
export const verifyTurnstile = async (secret: string, token: string | null, requestId: string) => {
  if (!token) throw new AppError(400, 'missing_challenge', 'Confirme que você não é um robô.')

  const passed = await ask(secret, token).catch((error: unknown) => {
    // if we cannot ask, we do not let the request through
    log('error', 'turnstile_unreachable', { requestId, ...describeError(error) })
    throw new AppError(503, 'challenge_unavailable', 'Não deu para confirmar que você não é um robô. Tente de novo.')
  })

  if (!passed) {
    throw new AppError(403, 'challenge_failed', 'A confirmação de que você não é um robô falhou. Tente de novo.')
  }
}
