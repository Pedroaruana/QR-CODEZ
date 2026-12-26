import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { codeAddresses, type CreatedCode } from '../../lib/codes/create'
import { readSquarePixels } from '../../lib/photo/read-pixels'
import { buildImage } from '../../lib/qr/build-image'
import { downloadCode } from '../../lib/qr/download'
import { paletteFromPixels } from '../../lib/qr/palette'
import type { PhotoPixels, Shape } from '../../lib/qr/render'
import type { PrintState } from '../../routes/print'
import { CodeCanvas } from '../code/code-canvas'
import { CodeOptions, type ColorChoice } from '../code/code-options'

const PREVIEW_SCALE = 12
const DOWNLOAD_SCALE = 40

const linkClass = 'border-b border-line pb-0.5 text-sm text-muted hover:border-accent hover:text-ink'

export const CodeReady = ({ result, onRestart }: { result: CreatedCode; onRestart: () => void }) => {
  const [shape, setShape] = useState<Shape>('square')
  const [color, setColor] = useState<ColorChoice>('photo')
  const [photo, setPhoto] = useState<PhotoPixels | null>(null)
  const [copied, setCopied] = useState('')
  const { page, panel } = codeAddresses(window.location.origin, result.created)

  useEffect(() => {
    let active = true

    fetch(result.photo)
      .then(response => response.blob())
      .then(blob => readSquarePixels(blob, 64))
      .then(pixels => active && setPhoto(pixels))
      // the code still works with a fixed color
      .catch((error: unknown) => console.error('could not read the photo colors', error))

    return () => {
      active = false
    }
  }, [result.photo])

  const settings = useMemo(() => ({ link: page, shape, color, photo }), [page, shape, color, photo])
  const image = useMemo(() => buildImage(settings, PREVIEW_SCALE), [settings])
  const photoColor = photo ? `rgb(${paletteFromPixels(photo.data).dark.join(' ')})` : null

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(panel)
      setCopied('Copiado.')
    } catch (error) {
      console.error('could not copy the panel link', error)
      setCopied('Não deu para copiar. Selecione o link e copie.')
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
        <div className="border border-accent p-5">
          <label htmlFor="panel" className="mb-2 block font-medium">
            Guarde o link do painel
          </label>
          <p className="mb-3 text-sm text-muted">
            Só com ele você vê as leituras, muda o destino ou apaga. Não dá para recuperar, e quem tiver o link também
            controla o código.
          </p>
          <input
            id="panel"
            readOnly
            value={panel}
            onFocus={event => event.target.select()}
            className="w-full border-b border-line bg-transparent py-2 font-mono text-xs outline-none focus:border-accent"
          />
          <div className="mt-3 flex items-center gap-4">
            <button type="button" onClick={copy} className="border border-line px-4 py-2 text-sm hover:border-ink">
              Copiar
            </button>
            <p role="status" className="text-sm text-muted">
              {copied}
            </p>
          </div>
        </div>
        <CodeOptions shape={shape} color={color} photoColor={photoColor} onShape={setShape} onColor={setColor} />
        <button
          type="button"
          onClick={download}
          disabled={!image}
          className="mt-8 min-h-14 w-full rounded-xs bg-ink text-[17px] font-medium text-night hover:bg-white disabled:opacity-40"
        >
          Baixar PNG
        </button>
        <div className="mt-6 flex flex-wrap gap-6">
          <Link
            to="/cartao"
            state={{ link: page, shape, color, photo: result.photo } satisfies PrintState}
            className={linkClass}
          >
            Cartão, story ou adesivo
          </Link>
          <Link to={`/f/${result.created.id}`} className={linkClass}>
            Ver a página do código
          </Link>
          <Link to={`/painel/${result.created.id}#${result.created.token}`} className={linkClass}>
            Abrir o painel
          </Link>
          <button type="button" onClick={onRestart} className={linkClass}>
            Criar outro
          </button>
        </div>
      </div>
      <div className="flex justify-center">
        {image && <CodeCanvas image={image} label={`QR code que abre ${page}`} />}
      </div>
    </section>
  )
}
