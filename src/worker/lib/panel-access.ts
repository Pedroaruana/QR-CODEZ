import type { Db } from '../db'
import { AppError } from '../errors'
import { findActiveCode } from './find-code'
import { hashToken } from './token'

// compares every character, so the time it takes does not tell how much of the hash was right
const sameText = (a: string, b: string) => {
  if (a.length !== b.length) return false

  let difference = 0

  for (let index = 0; index < a.length; index++) difference |= a.charCodeAt(index) ^ b.charCodeAt(index)

  return difference === 0
}

// the panel has no login: whoever has the secret link owns the code
// the page sends the token in a header, so it never goes in a url that could end up in a log
export const requireOwner = async (db: Db, id: string, authorization: string | undefined) => {
  const token = /^Bearer (\S+)$/.exec(authorization ?? '')?.[1]

  if (!token) throw new AppError(401, 'missing_token', 'Falta o link secreto do painel.')

  const code = await findActiveCode(db, id)

  if (!sameText(await hashToken(token), code.tokenHash)) {
    throw new AppError(401, 'invalid_token', 'Esse link do painel não confere.')
  }

  return code
}
