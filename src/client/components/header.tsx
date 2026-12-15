import { Link } from 'react-router'

export const Header = () => (
  <header className="fixed inset-x-0 top-0 z-30 flex items-baseline justify-between px-10 py-6">
    <Link to="/" className="font-bold tracking-tight">
      QR-CODEZ
    </Link>
    <nav>
      <Link to="/como-funciona" className="text-sm text-muted transition-colors hover:text-ink">
        Como funciona
      </Link>
    </nav>
  </header>
)
