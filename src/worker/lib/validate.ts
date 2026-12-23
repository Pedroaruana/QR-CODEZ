import type { Context } from 'hono'
import type { z } from 'zod'
import { AppError } from '../errors'

export const emptyToUndefined = (value: unknown) => (value === '' || value === null ? undefined : value)

// the first problem is enough for the person, and the messages are in the schemas
export const validate = <T extends z.ZodType>(schema: T, value: unknown): z.output<T> => {
  const parsed = schema.safeParse(value)

  if (!parsed.success) {
    throw new AppError(400, 'invalid_input', parsed.error.issues[0]?.message ?? 'Algum campo está errado.')
  }

  return parsed.data
}

export const readJson = async (c: Context): Promise<object> => {
  const body: unknown = await c.req.json().catch(() => null)

  if (typeof body !== 'object' || body === null) {
    throw new AppError(400, 'invalid_form', 'Não deu para ler o que foi enviado.')
  }

  return body
}
