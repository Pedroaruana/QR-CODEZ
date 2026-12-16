import { useMemo, useState, type ChangeEvent } from 'react'
import { CodeCanvas } from '../components/code/code-canvas'
import { CodeOptions, type ColorChoice } from '../components/code/code-options'
import { readSquarePixels } from '../lib/photo/read-pixels'
import { downloadCode } from '../lib/qr/download'
import { createMatrix } from '../lib/qr/matrix'
import { DEFAULT_PALETTE, PALETTES, paletteFromPixels } from '../lib/qr/palette'
import { renderCode, type PhotoPixels, type Shape } from '../lib/qr/render'
import { usePageTitle } from '../lib/use-page-title'

const MAX_LENGTH = 500
const PREVIEW_SCALE = 12
const DOWNLOAD_SCALE = 40

type CodeSettings = {
  link: string
  shape: Shape
  color: ColorChoice
  photo: PhotoPixels | null
}

const buildImage = ({ link, shape, color, photo }: CodeSettings, scale: number) => {
  if (!link) return null

  const fromPhoto = color === 'photo' && photo
  const palette = fromPhoto ? paletteFromPixels(photo.data) : color === 'photo' ? DEFAULT_PALETTE : PALETTES[color]

  try {
    return renderCode(createMatrix(link), { shape, scale, palette, photo: fromPhoto ? photo : undefined })
  } catch (error) {
    console.error('could not build the code', error)
    return null
  }
}

export const Ready = () => {
  usePageTitle('Criar código')
  const [link, setLink] = useState(() => window.location.origin)
  const [shape, setShape] = useState<Shape>('square')
  const [color, setColor] = useState<ColorChoice>('ink')
  const [photo, setPhoto] = useState<PhotoPixels | null>(null)
  const [message, setMessage] = useState('')

  const settings = useMemo(() => ({ link: link.trim(), shape, color, photo }), [link, shape, color, photo])
  const image = useMemo(() => buildImage(settings, PREVIEW_SCALE), [settings])
  const photoColor = useMemo(() => (photo ? `rgb(${paletteFromPixels(photo.data).dark.join(' ')})` : null), [photo])

  const choosePhoto = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]

    if (!file) return
    if (!file.type.startsWith('image/')) return setMessage('Esse arquivo não é uma imagem.')

    try {
      setPhoto(await readSquarePixels(file, 64))
      setColor('photo')
      setMessage('')
    } catch (error) {
      console.error('could not read the photo', error)
      setMessage('Não deu para abrir essa imagem. Tente JPG, PNG ou WebP.')
    }
  }

  const download = () => {
    const file = buildImage(settings, DOWNLOAD_SCALE)

    if (file) downloadCode(file, 'qr-codez.png')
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
        <input
          id="photo"
          type="file"
          accept="image/*"
          onChange={choosePhoto}
          className="w-full text-sm text-muted file:mr-4 file:rounded-xs file:border file:border-solid file:border-line file:bg-transparent file:px-4 file:py-2.5 file:text-ink hover:file:border-accent"
        />
        <p role="status" className="mt-3 text-sm text-muted">
          {message}
        </p>
        <CodeOptions shape={shape} color={color} photoColor={photoColor} onShape={setShape} onColor={setColor} />
        <button
          type="button"
          onClick={download}
          disabled={!image}
          className="mt-8 min-h-14 w-full rounded-xs bg-ink text-[17px] font-medium text-night hover:bg-white disabled:opacity-40"
        >
          Baixar PNG
        </button>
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
