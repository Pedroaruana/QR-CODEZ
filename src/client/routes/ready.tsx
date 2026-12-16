import { useMemo, useState, type ChangeEvent } from 'react'
import { CodeCanvas } from '../components/code/code-canvas'
import { readSquarePixels } from '../lib/photo/read-pixels'
import { createMatrix } from '../lib/qr/matrix'
import { paletteFromPixels } from '../lib/qr/palette'
import { renderCode, type PhotoPixels } from '../lib/qr/render'
import { usePageTitle } from '../lib/use-page-title'

const MAX_LENGTH = 500

const buildImage = (link: string, photo: PhotoPixels | null) => {
  if (!link) return null

  try {
    const options = photo ? { photo, palette: paletteFromPixels(photo.data) } : {}
    return renderCode(createMatrix(link), options)
  } catch (error) {
    console.error('could not build the code', error)
    return null
  }
}

export const Ready = () => {
  usePageTitle('Criar código')
  const [link, setLink] = useState(() => window.location.origin)
  const [photo, setPhoto] = useState<PhotoPixels | null>(null)
  const [message, setMessage] = useState('')

  const image = useMemo(() => buildImage(link.trim(), photo), [link, photo])

  const choosePhoto = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]

    if (!file) return
    if (!file.type.startsWith('image/')) return setMessage('Esse arquivo não é uma imagem.')

    try {
      setPhoto(await readSquarePixels(file, 64))
      setMessage('')
    } catch (error) {
      console.error('could not read the photo', error)
      setMessage('Não deu para abrir essa imagem. Tente JPG, PNG ou WebP.')
    }
  }

  return (
    <section className="grid min-h-screen items-center gap-10 px-10 pt-28 pb-16 lg:grid-cols-2">
      <div className="max-w-155">
        <h1 className="mb-8 text-[clamp(34px,4.4vw,68px)] leading-[0.98] font-medium tracking-tight">O seu código.</h1>
        <label htmlFor="link" className="mb-2 block font-mono text-xs text-muted">
          Link que o código abre
        </label>
        <input
          id="link"
          type="url"
          value={link}
          maxLength={MAX_LENGTH}
          placeholder="https://"
          onChange={event => setLink(event.target.value)}
          className="w-full border-b border-line bg-transparent py-2 font-mono text-sm outline-none focus:border-accent"
        />
        <label htmlFor="photo" className="mt-6 mb-2 block font-mono text-xs text-muted">
          Usar as cores de uma foto
        </label>
        <input id="photo" type="file" accept="image/*" onChange={choosePhoto} className="text-sm text-muted" />
        <p role="status" className="mt-3 text-sm text-muted">
          {message}
        </p>
      </div>
      <div className="flex justify-center">
        {image ? (
          <CodeCanvas image={image} label={`QR code que abre ${link}`} />
        ) : (
          <p className="text-muted">Digite um link para ver o código.</p>
        )}
      </div>
    </section>
  )
}
