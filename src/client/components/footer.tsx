import { Link } from 'react-router'

const linkClass = 'text-muted transition-colors hover:text-ink'

export const Footer = () => (
  <footer className="mt-24 grid gap-10 border-t border-line px-10 pt-11 pb-20 md:grid-cols-[2fr_1fr_1fr]">
    <div>
      <p className="mb-2 font-bold">QR-CODEZ</p>
      <p className="text-muted">A sua foto em 3D e depois num QR code nas cores dela.</p>
    </div>
    <nav aria-label="Produto" className="flex flex-col items-start gap-2.5">
      <Link to="/como-funciona" className={linkClass}>
        Como funciona
      </Link>
    </nav>
    <nav aria-label="Legal" className="flex flex-col items-start gap-2.5">
      <Link to="/termos" className={linkClass}>
        Termos de uso
      </Link>
      <Link to="/privacidade" className={linkClass}>
        Privacidade
      </Link>
      <Link to="/cookies" className={linkClass}>
        Cookies
      </Link>
    </nav>
  </footer>
)
