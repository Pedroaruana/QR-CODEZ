import type { CreateCodeResponse } from '../../../shared/api'
import type { Destination } from '../../../shared/codes'
import { api } from '../api'
import { preparePhoto } from '../photo/prepare'

export type NewCode = {
  photo: File
  destination: Destination
  link: string
  message: string
  challenge: string
}

// this is kept in the browser history, so the photo is a data url:
// a file in there makes the browser throw the whole entry away when going back
export type CreatedCode = {
  created: CreateCodeResponse
  photo: string
}

export const codeForm = ({ photo, destination, link, message, challenge }: NewCode) => {
  const form = new FormData()
  form.set('photo', photo)
  form.set('destination', destination)
  // only what the chosen destination uses is sent
  form.set('link', destination === 'link' ? link : '')
  form.set('message', destination === 'photo' ? message : '')
  form.set('cf-turnstile-response', challenge)

  return form
}

export const createCode = (code: NewCode) =>
  api<CreateCodeResponse>('/api/codes', { method: 'POST', body: codeForm(code) })

export const codeAddresses = (origin: string, { id, token }: Pick<CreateCodeResponse, 'id' | 'token'>) => ({
  page: `${origin}/f/${id}`,
  // the token goes after the #, so it never reaches the server inside an address
  panel: `${origin}/painel/${id}#${token}`,
})

// what leaves the browser is the cropped square, without the camera data
export const preparedFile = async (original: File) => {
  const { canvas, small } = await preparePhoto(original)
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.9))

  if (!blob) throw new Error('could not turn the photo into a file')

  return {
    file: new File([blob], 'foto.jpg', { type: 'image/jpeg' }),
    preview: canvas.toDataURL('image/jpeg', 0.9),
    small,
  }
}
