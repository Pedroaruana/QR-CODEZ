import { Link } from 'react-router'
import { usePageTitle } from '../lib/use-page-title'

export const NotFound = () => {
  usePageTitle('Página não encontrada')

  return (
    <section className="px-10 pt-36">
      <h1 className="mb-4 text-5xl leading-none font-medium tracking-tight">Página não encontrada</h1>
      <p className="mb-8 max-w-xl text-muted">
        O endereço está errado, ou a foto foi apagada, ou já passou dos 12 meses em que guardamos cada código.
      </p>
      <Link
        to="/"
        className="border-b border-line pb-0.5 text-sm text-muted transition-colors hover:border-accent hover:text-ink"
      >
        Voltar ao início
      </Link>
    </section>
  )
}
