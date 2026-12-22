import { Hono } from 'hono'
import { z } from 'zod'
import type { CodeView, CreateCodeResponse, PanelView } from '../../shared/api'
import {
  DESTINATIONS,
  isHttpLink,
  MAX_LINK,
  MAX_MESSAGE,
  MAX_PHOTO_BYTES,
  MAX_REPORT_DETAIL,
  REPORT_REASONS,
  RETENTION_MONTHS,
} from '../../shared/codes'
import type { AppEnv } from '../app'
import { codes, reports } from '../db/schema'
import { createDb } from '../db'
import { AppError } from '../errors'
import { describeError, log } from '../log'
import { findActiveCode } from '../lib/find-code'
import { limitBy } from '../middleware/rate-limit'
import { verifyTurnstile } from '../lib/turnstile'
import { requireOwner } from '../lib/panel-access'
import { detectPhoto } from '../lib/photo-file'
import { stripMetadata } from '../lib/strip-metadata'
import { hashToken, newId, newToken } from '../lib/token'

// the form adds a little to the photo, like the field names
const FORM_OVERHEAD = 64 * 1024

const emptyToUndefined = (value: unknown) => (value === '' || value === null ? undefined : value)

const fields = z
  .object({
    destination: z.preprocess(emptyToUndefined, z.enum(DESTINATIONS).default('photo')),
    link: z.preprocess(emptyToUndefined, z.string().trim().max(MAX_LINK, 'O link é grande demais.').optional()),
    message: z.preprocess(
      emptyToUndefined,
      z.string().trim().max(MAX_MESSAGE, `O recado passa de ${MAX_MESSAGE} letras.`).optional(),
    ),
  })
  .superRefine((value, context) => {
    if (value.destination !== 'link') return

    if (!value.link || !isHttpLink(value.link)) {
      context.addIssue({
        code: 'custom',
        path: ['link'],
        message: 'Coloque um link que comece com http:// ou https://.',
      })
    }
  })

const expiresFrom = (start: Date) => {
  const end = new Date(start)
  end.setUTCMonth(end.getUTCMonth() + RETENTION_MONTHS)

  return end
}

export const codesRoutes = new Hono<AppEnv>()

codesRoutes.post('/', limitBy('CREATE_LIMITER'), async c => {
  const declared = Number(c.req.header('content-length') ?? 0)

  if (declared > MAX_PHOTO_BYTES + FORM_OVERHEAD) {
    throw new AppError(413, 'photo_too_large', 'A foto é grande demais.')
  }

  const form = await c.req.formData().catch(() => {
    throw new AppError(400, 'invalid_form', 'Não deu para ler o que foi enviado.')
  })

  const challenge = form.get('cf-turnstile-response')
  await verifyTurnstile(c.env.TURNSTILE_SECRET, typeof challenge === 'string' ? challenge : null, c.get('requestId'))

  const photo = form.get('photo')

  if (!(photo instanceof File) || photo.size === 0) {
    throw new AppError(400, 'missing_photo', 'Falta a foto.')
  }

  if (photo.size > MAX_PHOTO_BYTES) throw new AppError(413, 'photo_too_large', 'A foto é grande demais.')

  const bytes = new Uint8Array(await photo.arrayBuffer())
  const kind = detectPhoto(bytes)

  if (!kind) throw new AppError(415, 'unsupported_photo', 'Use uma foto JPG, PNG ou WebP.')

  const clean = stripMetadata(bytes, kind)

  if (!clean) throw new AppError(415, 'broken_photo', 'Não deu para ler essa foto. Tente outra.')

  const parsed = fields.safeParse({
    destination: form.get('destination'),
    link: form.get('link'),
    message: form.get('message'),
  })

  if (!parsed.success) {
    throw new AppError(400, 'invalid_input', parsed.error.issues[0]?.message ?? 'Algum campo está errado.')
  }

  const { destination, link, message } = parsed.data
  const id = newId()
  const token = newToken()
  const photoKey = `photos/${id}.${kind.extension}`
  const now = new Date()

  await c.env.PHOTOS.put(photoKey, clean, { httpMetadata: { contentType: kind.type } })

  try {
    await createDb(c.env.DB)
      .insert(codes)
      .values({
        id,
        tokenHash: await hashToken(token),
        destination,
        link: destination === 'link' ? link : null,
        message: message ?? null,
        photoKey,
        createdAt: now,
        expiresAt: expiresFrom(now),
      })
  } catch (error) {
    // without the row nobody can ever reach the photo, so it should not stay in the bucket
    await c.env.PHOTOS.delete(photoKey).catch(() => undefined)
    log('error', 'code_insert_failed', { requestId: c.get('requestId'), ...describeError(error) })
    throw error
  }

  log('info', 'code_created', { requestId: c.get('requestId'), codeId: id })

  const response: CreateCodeResponse = { id, token, expiresAt: expiresFrom(now).toISOString() }

  c.header('cache-control', 'no-store')

  return c.json(response, 201)
})

codesRoutes.get('/:id', async c => {
  const code = await findActiveCode(createDb(c.env.DB), c.req.param('id'))

  const view: CodeView = {
    id: code.id,
    destination: code.destination,
    link: code.destination === 'link' ? code.link : null,
    message: code.message,
  }

  return c.json(view)
})

codesRoutes.get('/:id/photo', async c => {
  const code = await findActiveCode(createDb(c.env.DB), c.req.param('id'))
  const photo = code.photoKey ? await c.env.PHOTOS.get(code.photoKey) : null

  if (!photo) throw new AppError(404, 'not_found', 'Essa foto não está mais aqui.')

  return new Response(photo.body, {
    headers: {
      'content-type': photo.httpMetadata?.contentType ?? 'application/octet-stream',
      'cache-control': 'public, max-age=300',
    },
  })
})

codesRoutes.get('/:id/panel', async c => {
  const code = await requireOwner(createDb(c.env.DB), c.req.param('id'), c.req.header('authorization'))

  const view: PanelView = {
    id: code.id,
    destination: code.destination,
    link: code.link,
    message: code.message,
    createdAt: code.createdAt.toISOString(),
    expiresAt: code.expiresAt.toISOString(),
  }

  c.header('cache-control', 'no-store')

  return c.json(view)
})

const reportBody = z.object({
  reason: z.enum(REPORT_REASONS, 'Escolha um motivo.'),
  detail: z.preprocess(
    emptyToUndefined,
    z.string().trim().max(MAX_REPORT_DETAIL, 'O texto está grande demais.').optional(),
  ),
})

// anyone can report, so the only guard is the limit per minute
codesRoutes.post('/:id/reports', limitBy('REPORT_LIMITER'), async c => {
  const db = createDb(c.env.DB)
  const code = await findActiveCode(db, c.req.param('id'))
  const parsed = reportBody.safeParse(await c.req.json().catch(() => null))

  if (!parsed.success) {
    throw new AppError(400, 'invalid_input', parsed.error.issues[0]?.message ?? 'Algum campo está errado.')
  }

  await db.insert(reports).values({
    id: crypto.randomUUID(),
    codeId: code.id,
    reason: parsed.data.reason,
    detail: parsed.data.detail ?? null,
    createdAt: new Date(),
  })

  log('info', 'report_received', { requestId: c.get('requestId'), codeId: code.id, reason: parsed.data.reason })

  return c.json({ status: 'received' }, 201)
})
