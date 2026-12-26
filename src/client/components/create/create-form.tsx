import { useState, type ChangeEvent, type FormEvent } from 'react'
import { Link } from 'react-router'
import { MAX_MESSAGE, type Destination } from '../../../shared/codes'
import { createCode, preparedFile, type CreatedCode } from '../../lib/codes/create'
import { PhotoError } from '../../lib/photo/prepare'
import { useFileDrop } from '../../lib/use-file-drop'
import { DestinationFields } from '../destination-fields'
import { Turnstile } from '../turnstile'

type Prepared = Awaited<ReturnType<typeof preparedFile>>

const linkClass = 'border-b border-line hover:border-accent hover:text-ink'

export const CreateForm = ({ onCreated }: { onCreated: (result: CreatedCode) => void }) => {
  const [photo, setPhoto] = useState<Prepared | null>(null)
  const [destination, setDestination] = useState<Destination>('photo')
  const [link, setLink] = useState('')
  const [message, setMessage] = useState('')
  const [challenge, setChallenge] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)

  const openPhoto = async (file: File) => {
    try {
      setPhoto(await preparedFile(file))
      setError('')
    } catch (problem) {
      console.error('could not open the photo', problem)
      setError(problem instanceof PhotoError ? problem.message : 'Não deu para abrir essa imagem.')
    }
  }

  const dragging = useFileDrop(openPhoto)

  const choosePhoto = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]

    if (file) void openPhoto(file)
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()

    if (!photo) return setError('Escolha uma foto.')
    if (!challenge) return setError('Espere a verificação contra robôs terminar.')

    setSending(true)
    setError('')

    try {
      const created = await createCode({ photo: photo.file, destination, link, message, challenge })
      onCreated({ created, photo: photo.preview })
    } catch (problem) {
      console.error('could not create the code', problem)
      setError(problem instanceof Error ? problem.message : 'Não deu para criar o código agora.')
      // the answer of the check only works once, so it starts again
      setChallenge(null)
      setAttempt(current => current + 1)
      setSending(false)
    }
  }

  return (
    <section className="grid min-h-screen items-center gap-10 px-10 pt-28 pb-16 lg:grid-cols-2">
      <form onSubmit={submit} noValidate className="flex max-w-155 flex-col gap-6">
        <h1 className="text-[clamp(34px,4.4vw,68px)] leading-[0.98] font-medium tracking-tight">Crie o seu código.</h1>
        <label className="flex flex-col gap-2 text-sm text-muted">
          Foto (ou arraste para a página)
          <input
            type="file"
            accept="image/*"
            onChange={choosePhoto}
            className="w-full text-sm text-muted file:mr-4 file:rounded-xs file:border file:border-solid file:border-line file:bg-transparent file:px-4 file:py-2.5 file:text-ink hover:file:border-accent"
          />
        </label>
        <p className="font-mono text-xs text-muted">O que o código abre</p>
        <DestinationFields destination={destination} link={link} onDestination={setDestination} onLink={setLink} />
        {destination === 'photo' && (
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
        )}
        <Turnstile key={attempt} onToken={setChallenge} />
        <p role="alert" className="min-h-5 text-sm">
          {error}
        </p>
        <button
          type="submit"
          disabled={sending}
          className="min-h-14 w-full rounded-xs bg-ink text-[17px] font-medium text-night hover:bg-white disabled:opacity-40"
        >
          {sending ? 'Criando...' : 'Criar código'}
        </button>
        <p className="text-sm text-muted">
          Guardamos a foto por 12 meses. Ao criar, você aceita os{' '}
          <Link to="/termos" className={linkClass}>
            termos
          </Link>{' '}
          e a{' '}
          <Link to="/privacidade" className={linkClass}>
            política de privacidade
          </Link>
          , e confirma que pode usar essa foto.
        </p>
      </form>
      <div className="flex flex-col items-center gap-3">
        <div className="aspect-square w-full max-w-[min(70vh,560px)] bg-ink/5">
          {photo ? (
            <img src={photo.preview} alt="A foto escolhida, já recortada" className="size-full object-cover" />
          ) : (
            <p className="grid size-full place-items-center text-muted">A foto aparece aqui.</p>
          )}
        </div>
        {photo?.small && <p className="font-mono text-xs text-muted">Foto pequena: ela pode ficar sem nitidez.</p>}
      </div>
      {dragging && (
        <div className="pointer-events-none fixed inset-3 z-50 grid place-items-center border border-dashed border-accent bg-night/80 text-3xl">
          Solte a foto
        </div>
      )}
    </section>
  )
}
