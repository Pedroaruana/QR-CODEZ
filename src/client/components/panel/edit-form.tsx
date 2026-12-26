import { useState, type FormEvent } from 'react'
import type { PanelView } from '../../../shared/api'
import { MAX_MESSAGE } from '../../../shared/codes'
import { api, bearer } from '../../lib/api'
import { DestinationFields } from '../destination-fields'

type EditFormProps = {
  panel: PanelView
  token: string
  onSaved: (panel: PanelView) => void
}

export const EditForm = ({ panel, token, onSaved }: EditFormProps) => {
  const [destination, setDestination] = useState(panel.destination)
  const [link, setLink] = useState(panel.link ?? '')
  const [message, setMessage] = useState(panel.message ?? '')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    setSaved(false)

    try {
      onSaved(
        await api<PanelView>(`/api/codes/${panel.id}`, {
          method: 'PUT',
          headers: { ...bearer(token), 'content-type': 'application/json' },
          body: JSON.stringify({ destination, link, message }),
        }),
      )
      setSaved(true)
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Não deu para salvar agora.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-6">
      <h2 className="font-mono text-xs text-muted">O que o código abre</h2>
      <p className="text-sm text-muted">Pode mudar à vontade. O código impresso continua o mesmo.</p>
      <DestinationFields destination={destination} link={link} onDestination={setDestination} onLink={setLink} />
      <label className="flex flex-col gap-2 text-sm text-muted">
        Recado (opcional)
        <textarea
          value={message}
          onChange={event => setMessage(event.target.value)}
          maxLength={MAX_MESSAGE}
          rows={3}
          className="border border-line bg-transparent p-3 text-base text-ink"
        />
      </label>
      <p role="status" className="min-h-5 text-sm">
        {error || (saved ? 'Salvo.' : '')}
      </p>
      <button
        type="submit"
        disabled={saving}
        className="self-start border border-accent px-6 py-3 transition-colors hover:bg-accent/10 disabled:opacity-50"
      >
        {saving ? 'Salvando...' : 'Salvar'}
      </button>
    </form>
  )
}
