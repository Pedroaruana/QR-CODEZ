import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import type { PanelView } from '../../shared/api'
import { ReadsSummary } from '../components/panel/reads-summary'
import { api, ApiError } from '../lib/api'
import { usePageTitle } from '../lib/use-page-title'

type State = { status: 'loading' } | { status: 'ready'; panel: PanelView } | { status: 'failed'; message: string }

// the token stays after the # so it never goes to the server in the address
const readToken = () => window.location.hash.slice(1)

const NO_TOKEN = 'Falta a parte secreta do endereço. Abra o link completo que você recebeu.'

export const Panel = () => {
  const { id = '' } = useParams()
  const [token] = useState(readToken)
  const [state, setState] = useState<State>(token ? { status: 'loading' } : { status: 'failed', message: NO_TOKEN })
  usePageTitle('Painel do código')

  useEffect(() => {
    if (!token) return

    const request = new AbortController()

    api<PanelView>(`/api/codes/${id}/panel`, { headers: { authorization: `Bearer ${token}` }, signal: request.signal })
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
    <section className="max-w-3xl px-10 pt-36 pb-16">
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
      <ReadsSummary reads={panel.reads} />
    </section>
  )
}
