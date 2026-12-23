import { useRef, useState } from 'react'
import { api, bearer } from '../../lib/api'

type DeleteCodeProps = {
  id: string
  token: string
  onDeleted: () => void
}

export const DeleteCode = ({ id, token, onDeleted }: DeleteCodeProps) => {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState(false)

  const confirm = async () => {
    setDeleting(true)
    setError('')

    try {
      await api(`/api/codes/${id}`, { method: 'DELETE', headers: bearer(token) })
      onDeleted()
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Não deu para apagar agora.')
      setDeleting(false)
    }
  }

  return (
    <div>
      <h2 className="mb-3 font-mono text-xs text-muted">Apagar</h2>
      <p className="mb-6 max-w-xl text-sm text-muted">
        Apaga a foto e o recado de vez. O código impresso deixa de abrir qualquer coisa.
      </p>
      <button
        type="button"
        onClick={() => dialogRef.current?.showModal()}
        className="border border-line px-6 py-3 transition-colors hover:border-ink"
      >
        Apagar este código
      </button>
      <dialog
        ref={dialogRef}
        aria-labelledby="delete-title"
        className="m-auto w-[min(480px,94vw)] border border-[#27304a] bg-[#070a12] p-8 text-ink backdrop:bg-night/85"
      >
        <h3 id="delete-title" className="mb-3 text-2xl font-medium">
          Apagar de vez?
        </h3>
        <p className="mb-6 text-sm text-muted">
          Não dá para desfazer. A foto e o recado somem e o código impresso para de funcionar.
        </p>
        <p role="alert" className="min-h-5 text-sm">
          {error}
        </p>
        <div className="mt-4 flex gap-4">
          <button
            type="button"
            disabled={deleting}
            onClick={confirm}
            className="border border-accent px-6 py-3 transition-colors hover:bg-accent/10 disabled:opacity-50"
          >
            {deleting ? 'Apagando...' : 'Apagar'}
          </button>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            className="px-6 py-3 text-muted hover:text-ink"
          >
            Cancelar
          </button>
        </div>
      </dialog>
    </div>
  )
}
