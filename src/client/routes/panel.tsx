import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import type { PanelView } from '../../shared/api'
import { DeleteCode } from '../components/panel/delete-code'
import { EditForm } from '../components/panel/edit-form'
import { ReadsSummary } from '../components/panel/reads-summary'
import { api, ApiError, bearer } from '../lib/api'
import { usePageTitle } from '../lib/use-page-title'

type State =
  | { status: 'loading' }
  | { status: 'deleted' }
  | { status: 'ready'; panel: PanelView }
  | { status: 'failed'; message: string }

const NO_TOKEN = 'Falta a parte secreta do endereço. Abra o link completo que você recebeu.'

// the token stays after the # so it never goes to the server in the address
export const Panel = () => {
  const { id = '' } = useParams()
  const token = useLocation().hash.slice(1)

  // a new address starts the page over, so an old answer never shows next to a new token
  return <PanelContent key={`${id}#${token}`} id={id} token={token} />
}

const PanelContent = ({ id, token }: { id: string; token: string }) => {
  const [state, setState] = useState<State>(token ? { status: 'loading' } : { status: 'failed', message: NO_TOKEN })
  usePageTitle('Painel do código')

  useEffect(() => {
    if (!token) return

    const request = new AbortController()

    api<PanelView>(`/api/codes/${id}/panel`, { headers: bearer(token), signal: request.signal })
      .then(panel => setState({ status: 'ready', panel }))
      .catch((error: unknown) => {
        if (request.signal.aborted) return

        console.error('could not open the panel', error)
        setState({
          status: 'failed',
          message: error instanceof ApiError ? error.message : 'Não deu para abrir o painel agora. Tente de novo.',
        })
      })

    return () => request.abort()
  }, [id, token])

  if (state.status === 'loading') return <p className="px-10 pt-36 text-muted">Abrindo o painel...</p>

  if (state.status === 'deleted') {
    return (
      <section className="max-w-xl px-10 pt-36">
        <h1 className="mb-4 text-5xl leading-none font-medium tracking-tight">Código apagado</h1>
        <p className="mb-8 text-muted">A foto e o recado foram apagados.</p>
        <Link
          to="/"
          className="border-b border-line pb-0.5 text-sm text-muted transition-colors hover:border-accent hover:text-ink"
        >
          Voltar ao início
        </Link>
      </section>
    )
  }

  if (state.status === 'failed') {
    return (
      <section className="max-w-xl px-10 pt-36">
        <h1 className="mb-4 text-5xl leading-none font-medium tracking-tight">Painel do código</h1>
        <p className="text-muted">{state.message}</p>
      </section>
    )
  }

  const { panel } = state

  return (
    <section className="max-w-5xl px-10 pt-36 pb-16">
      <h1 className="mb-4 text-5xl leading-none font-medium tracking-tight">Painel do código</h1>
      <p className="mb-12 text-muted">
        Guardamos a foto até {new Date(panel.expiresAt).toLocaleDateString('pt-BR')}.{' '}
        <Link
          to={`/f/${panel.id}`}
          className="border-b border-line pb-0.5 transition-colors hover:border-accent hover:text-ink"
        >
          Ver a página do código
        </Link>
      </p>
      <div className="grid gap-16 md:grid-cols-2">
        <ReadsSummary reads={panel.reads} />
        <EditForm
          key={panel.id}
          panel={panel}
          token={token}
          onSaved={next => setState({ status: 'ready', panel: next })}
        />
      </div>
      <div className="mt-16 border-t border-line pt-12">
        <DeleteCode id={panel.id} token={token} onDeleted={() => setState({ status: 'deleted' })} />
      </div>
    </section>
  )
}
