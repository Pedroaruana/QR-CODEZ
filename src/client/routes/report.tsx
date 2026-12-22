import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { MAX_REPORT_DETAIL, REPORT_REASONS, type ReportReason } from '../../shared/codes'
import { api } from '../lib/api'
import { usePageTitle } from '../lib/use-page-title'

const LABELS: Record<ReportReason, string> = {
  intimate: 'Imagem íntima de alguém sem permissão',
  violence: 'Violência ou ameaça',
  scam: 'Golpe ou fraude',
  rights: 'Foto minha ou de outra pessoa usada sem autorização',
}

const linkClass = 'border-b border-line pb-0.5 text-sm text-muted transition-colors hover:border-accent hover:text-ink'

export const Report = () => {
  const { id = '' } = useParams()
  const [reason, setReason] = useState<ReportReason | null>(null)
  const [detail, setDetail] = useState('')
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  usePageTitle('Denunciar')

  const submit = async (event: FormEvent) => {
    event.preventDefault()

    if (!reason) return setError('Escolha um motivo.')

    setSending(true)
    setError('')

    try {
      await api(`/api/codes/${id}/reports`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ reason, detail }),
      })
      setSent(true)
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Não deu para enviar agora.')
    } finally {
      setSending(false)
    }
  }

  if (sent) {
    return (
      <section className="max-w-xl px-10 pt-36">
        <h1 className="mb-4 text-5xl leading-none font-medium tracking-tight">Recebemos o aviso</h1>
        <p className="mb-8 text-muted">Vamos olhar essa foto. Obrigado por avisar.</p>
        <Link to="/" className={linkClass}>
          Voltar ao início
        </Link>
      </section>
    )
  }

  return (
    <section className="max-w-xl px-10 pt-36 pb-16">
      <h1 className="mb-4 text-5xl leading-none font-medium tracking-tight">Denunciar esta foto</h1>
      <p className="mb-8 text-muted">Escolha o que está errado. Não pedimos seu nome nem guardamos seu endereço.</p>
      <form onSubmit={submit} className="flex flex-col gap-6">
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-3 text-sm text-muted">Motivo</legend>
          {REPORT_REASONS.map(value => (
            <label key={value} className="flex cursor-pointer items-center gap-3">
              <input
                type="radio"
                name="reason"
                value={value}
                checked={reason === value}
                onChange={() => {
                  setReason(value)
                  setError('')
                }}
                className="accent-accent"
              />
              {LABELS[value]}
            </label>
          ))}
        </fieldset>
        <label className="flex flex-col gap-2 text-sm text-muted">
          Quer contar mais? (opcional)
          <textarea
            value={detail}
            onChange={event => setDetail(event.target.value)}
            maxLength={MAX_REPORT_DETAIL}
            rows={4}
            className="border border-line bg-transparent p-3 text-base text-ink"
          />
        </label>
        <p role="alert" className="min-h-5 text-sm text-ink">
          {error}
        </p>
        <div className="flex items-center gap-6">
          <button
            type="submit"
            disabled={sending}
            className="border border-accent px-6 py-3 transition-colors hover:bg-accent/10 disabled:opacity-50"
          >
            {sending ? 'Enviando...' : 'Enviar denúncia'}
          </button>
          <Link to={`/f/${id}`} className={linkClass}>
            Voltar
          </Link>
        </div>
      </form>
    </section>
  )
}
