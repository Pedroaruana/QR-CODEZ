import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import type { ColorChoice } from '../components/code/code-options'
import { readSquarePixels } from '../lib/photo/read-pixels'
import { drawPiece, FONTS, FORMATS, type PieceFormat } from '../lib/print/draw'
import { buildImage, paletteFor } from '../lib/qr/build-image'
import { imageToCanvas, saveCanvas } from '../lib/qr/download'
import type { PhotoPixels, Shape } from '../lib/qr/render'
import { usePageTitle } from '../lib/use-page-title'

export type PrintState = {
  link: string
  shape: Shape
  color: ColorChoice
  // a data url and not a file, a file in the browser history loses the whole entry when going back
  photo: string | null
}

type Photo = { bitmap: ImageBitmap; pixels: PhotoPixels }

const CODE_SCALE = 40
const MAX_PHRASE = 40

const inputClass = 'w-full border-b border-line bg-transparent py-2 outline-none focus:border-accent'
const labelClass = 'mt-6 mb-2 block font-mono text-xs text-muted'
const backClass = 'mt-6 block w-fit border-b border-line pb-0.5 text-sm text-muted hover:border-accent hover:text-ink'

export const Print = () => {
  usePageTitle('Cartão, story e adesivo')
  const state = useLocation().state as PrintState | null
  const navigate = useNavigate()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [format, setFormat] = useState<PieceFormat>('card')
  const [phrase, setPhrase] = useState('Aponte a câmera.')
  const [link, setLink] = useState(() => state?.link || window.location.origin)
  // the data url that came from the code screen, or the file chosen here
  const [source, setSource] = useState<Blob | string | null>(state?.photo ?? null)
  const [photo, setPhoto] = useState<Photo | null>(null)
  const [error, setError] = useState('')

  const shape = state?.shape ?? 'square'
  // with a photo and no choice made before, the code takes the photo colors
  const color = state?.color ?? 'photo'

  useEffect(() => {
    if (!source) return

    let active = true
    const blob = typeof source === 'string' ? fetch(source).then(response => response.blob()) : Promise.resolve(source)

    blob
      .then(file =>
        Promise.all([createImageBitmap(file, { imageOrientation: 'from-image' }), readSquarePixels(file, 64)]),
      )
      .then(([bitmap, pixels]) => {
        if (!active) return

        setPhoto({ bitmap, pixels })
        setError('')
      })
      .catch((problem: unknown) => {
        console.error('could not read the photo', problem)
        if (active) setError('Não deu para abrir essa imagem. Tente JPG, PNG ou WebP.')
      })

    return () => {
      active = false
    }
  }, [source])

  const pixels = photo?.pixels ?? null
  const code = useMemo(() => {
    const image = buildImage({ link: link.trim(), shape, color, photo: pixels }, CODE_SCALE)

    return image ? imageToCanvas(image) : null
  }, [link, shape, color, pixels])

  // only the sticker has no photo on it
  const ready = Boolean(code) && (format === 'sticker' || Boolean(photo))

  useEffect(() => {
    let active = true

    // the canvas does not wait for web fonts by itself
    Promise.all(FONTS.map(font => document.fonts.load(font)))
      .catch((problem: unknown) => console.error('could not load the fonts', problem))
      .then(() => {
        const canvas = canvasRef.current

        if (!active || !canvas || !code) return

        drawPiece(canvas, format, {
          photo: photo?.bitmap ?? null,
          code,
          phrase,
          palette: paletteFor(color, photo?.pixels ?? null),
        })
      })

    return () => {
      active = false
    }
  }, [format, phrase, code, color, photo])

  const choosePhoto = (event: ChangeEvent<HTMLInputElement>) => {
    const chosen = event.target.files?.[0]

    if (!chosen) return
    if (!chosen.type.startsWith('image/')) return setError('Esse arquivo não é uma imagem.')

    setSource(chosen)
  }

  return (
    <section className="grid min-h-screen items-center gap-10 px-10 pt-28 pb-16 lg:grid-cols-2">
      <div className="max-w-155">
        <h1 className="mb-8 text-[clamp(34px,4.4vw,68px)] leading-[0.98] font-medium tracking-tight">
          Leve para o mundo.
        </h1>
        <div role="group" aria-label="Modelo" className="grid grid-cols-3 gap-3">
          {(Object.keys(FORMATS) as PieceFormat[]).map(value => (
            <button
              key={value}
              type="button"
              aria-pressed={format === value}
              onClick={() => setFormat(value)}
              className="rounded-xs border border-line px-3 py-3.5 aria-pressed:border-accent aria-pressed:bg-accent/10"
            >
              {FORMATS[value].label}
            </button>
          ))}
        </div>
        <label htmlFor="phrase" className={labelClass}>
          Frase
        </label>
        <input
          id="phrase"
          value={phrase}
          maxLength={MAX_PHRASE}
          onChange={event => setPhrase(event.target.value)}
          className={inputClass}
        />
        <label htmlFor="link" className={labelClass}>
          Link que o código abre
        </label>
        <input
          id="link"
          type="url"
          value={link}
          maxLength={500}
          placeholder="https://"
          onChange={event => setLink(event.target.value)}
          className={`${inputClass} font-mono text-sm`}
        />
        <label htmlFor="photo" className={labelClass}>
          {source ? 'Trocar a foto' : 'Foto'}
        </label>
        <input
          id="photo"
          type="file"
          accept="image/*"
          onChange={choosePhoto}
          className="w-full text-sm text-muted file:mr-4 file:rounded-xs file:border file:border-solid file:border-line file:bg-transparent file:px-4 file:py-2.5 file:text-ink hover:file:border-accent"
        />
        <p role="status" className="mt-3 min-h-5 text-sm text-muted">
          {error}
        </p>
        <button
          type="button"
          onClick={() => canvasRef.current && saveCanvas(canvasRef.current, `qr-codez-${format}.png`)}
          disabled={!ready}
          className="mt-4 min-h-14 w-full rounded-xs bg-ink text-[17px] font-medium text-night hover:bg-white disabled:opacity-40"
        >
          Baixar PNG
        </button>
        {/* going back in history keeps the code that was just created on the screen */}
        {state ? (
          <button type="button" onClick={() => navigate(-1)} className={backClass}>
            Voltar ao código
          </button>
        ) : (
          <Link to="/codigo" className={backClass}>
            Criar um código
          </Link>
        )}
      </div>
      <div className="flex justify-center">
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={`Prévia: ${FORMATS[format].label}`}
          className={`h-auto max-h-[80vh] w-auto max-w-full ${ready ? '' : 'hidden'}`}
        />
        {!ready && <p className="text-muted">{code ? 'Escolha uma foto para ver a peça.' : 'Digite um link.'}</p>}
      </div>
    </section>
  )
}
