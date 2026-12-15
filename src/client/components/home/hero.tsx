import { Link } from 'react-router'

export const Hero = () => (
  <section className="flex min-h-screen flex-col justify-end px-10 pt-28 pb-20">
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
    <Link to="/como-funciona" className="w-fit border-b border-accent pb-0.5 transition-colors hover:text-accent">
      Ver como funciona
    </Link>
  </section>
)
