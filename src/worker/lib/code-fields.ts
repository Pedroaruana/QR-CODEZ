import { z } from 'zod'
import { DESTINATIONS, isHttpLink, MAX_LINK, MAX_MESSAGE } from '../../shared/codes'
import { emptyToUndefined } from './validate'

// what a person can set on a code, when creating it and when changing it later
export const codeFields = z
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
