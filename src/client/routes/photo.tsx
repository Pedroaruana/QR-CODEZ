import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import type { CodeView } from '../../shared/api'
import { api, ApiError } from '../lib/api'
import { usePageTitle } from '../lib/use-page-title'
import { NotFound } from './not-found'

type State = { status: 'loading' } | { status: 'ready'; code: CodeView } | { status: 'missing' } | { status: 'failed' }

const linkClass = 'border-b border-line pb-0.5 text-sm text-muted transition-colors hover:border-accent hover:text-ink'

export const Photo = () => {
  const { id = '' } = useParams()
  const [state, setState] = useState<State>({ status: 'loading' })
  usePageTitle('Uma foto para você')

  useEffect(() => {
    const request = new AbortController()

    api<CodeView>(`/api/codes/${id}`, { signal: request.signal })
      .then(code => setState({ status: 'ready', code }))
      .catch((error: unknown) => {
        if (request.signal.aborted) return

        if (error instanceof ApiError && error.status === 404) return setState({ status: 'missing' })

        console.error('could not open the code', error)
        setState({ status: 'failed' })
      })

    return () => request.abort()
  }, [id])

  if (state.status === 'missing') return <NotFound />

  if (state.status === 'failed') {
    return <p className="px-10 pt-36 text-muted">Não deu para abrir essa foto agora. Tente de novo em instantes.</p>
  }

  return (
    <section className="flex flex-col items-center gap-8 px-6 pt-28 pb-16">
      <div className="aspect-square w-[min(90vw,55vh)] bg-ink/5">
        {state.status === 'ready' && (
          <img src={`/api/codes/${id}/photo`} alt="Foto compartilhada com você" className="size-full object-cover" />
        )}
      </div>
      {state.status === 'ready' && state.code.message && (
        <p className="max-w-xl text-center text-2xl leading-snug whitespace-pre-wrap">{state.code.message}</p>
      )}
      <div className="flex gap-8">
        <Link to="/" className={linkClass}>
          Criar a sua foto em código
        </Link>
        {state.status === 'ready' && (
          <Link to={`/f/${id}/denunciar`} className={linkClass}>
            Denunciar
          </Link>
        )}
      </div>
    </section>
  )
}
