import { useMemo, useState } from 'react'
import { CodeCanvas } from '../components/code/code-canvas'
import { createMatrix } from '../lib/qr/matrix'
import { renderCode } from '../lib/qr/render'
import { usePageTitle } from '../lib/use-page-title'

const MAX_LENGTH = 500

export const Ready = () => {
  usePageTitle('Criar código')
  const [link, setLink] = useState(() => window.location.origin)

  const image = useMemo(() => (link.trim() ? renderCode(createMatrix(link.trim())) : null), [link])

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
