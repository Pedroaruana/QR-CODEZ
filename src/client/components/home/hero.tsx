import { Link } from 'react-router'
import { PhotoStage } from '../photo-stage'

export const Hero = () => (
  <section className="grid min-h-screen items-end gap-10 px-10 pt-28 pb-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
    <div className="flex flex-col justify-end">
      <h1 className="mb-8 text-[clamp(34px,4.6vw,68px)] leading-[0.98] font-medium tracking-tight text-balance">
        <span className="line">
          <span>A sua foto</span>
        </span>
        <span className="line">
          <span>vira o código.</span>
        </span>
      </h1>
      <p className="mb-8 max-w-[34ch] text-[#b8bfce]">
        Envie uma foto. Ela ganha profundidade, ganha movimento e se desmonta num QR code nas cores dela.
      </p>
      <div className="flex flex-wrap items-center gap-6">
        <Link
          to="/codigo"
          className="rounded-xs bg-ink px-6 py-3 font-medium text-night transition-colors hover:bg-white"
        >
          Criar um código
        </Link>
        <Link to="/como-funciona" className="border-b border-accent pb-0.5 transition-colors hover:text-accent">
          Ver como funciona
        </Link>
      </div>
    </div>
    <div className="flex justify-center lg:self-center">
      {/* there is no window while the page is written at build time */}
      <PhotoStage codeText={typeof window === 'undefined' ? '' : window.location.origin} />
    </div>
  </section>
)
