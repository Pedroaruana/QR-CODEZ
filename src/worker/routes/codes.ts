import { Hono } from 'hono'
import { z } from 'zod'
import type { CodeView, CreateCodeResponse } from '../../shared/api'
import { MAX_PHOTO_BYTES, MAX_REPORT_DETAIL, REPORT_REASONS, RETENTION_MONTHS } from '../../shared/codes'
import type { AppEnv } from '../app'
import { codes, reports } from '../db/schema'
import { createDb } from '../db'
import { AppError } from '../errors'
import { describeError, log } from '../log'
import { findActiveCode } from '../lib/find-code'
import { codeFields } from '../lib/code-fields'
import { emptyToUndefined, readJson, validate } from '../lib/validate'
import { limitBy } from '../middleware/rate-limit'
import { verifyTurnstile } from '../lib/turnstile'
import { detectPhoto } from '../lib/photo-file'
import { stripMetadata } from '../lib/strip-metadata'
import { hashToken, newId, newToken } from '../lib/token'

// the form adds a little to the photo, like the field names
const FORM_OVERHEAD = 64 * 1024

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

  const { destination, link, message } = validate(codeFields, {
    destination: form.get('destination'),
    link: form.get('link'),
    message: form.get('message'),
  })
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
  const { reason, detail } = validate(reportBody, await readJson(c))

  await db.insert(reports).values({
    id: crypto.randomUUID(),
    codeId: code.id,
    reason,
    detail: detail ?? null,
    createdAt: new Date(),
  })

  log('info', 'report_received', { requestId: c.get('requestId'), codeId: code.id, reason })

  return c.json({ status: 'received' }, 201)
})
