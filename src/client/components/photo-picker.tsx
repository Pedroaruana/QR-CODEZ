import { useRef, type ChangeEvent, type RefObject } from 'react'

type PhotoPickerProps = {
  dialogRef: RefObject<HTMLDialogElement | null>
  onPick: (file: File) => void
}

const GOOD = [
  'Um assunto principal: pessoa, bicho ou objeto.',
  'Espaço ao redor dele, sem cortar a cabeça nem as patas.',
  'Fundo com cor ou foco diferente do assunto.',
  'Boa luz e pelo menos 1000 pixels de lado.',
]

const LIMITS = [
  'JPG, PNG ou WebP, até 15 MB. Fotos HEIC do iPhone podem não abrir.',
  'A foto é cortada no centro, em quadrado.',
  'Fios de cabelo, cordas, vidro e fumaça podem ser mal recortados.',
  'Paisagens e cenas cheias de detalhe ficam só com profundidade, sem destaque do assunto.',
  'A foto só tem a frente, por isso o giro é curto.',
  'No primeiro uso o navegador baixa cerca de 70 MB de modelos.',
]

const List = ({ title, items }: { title: string; items: string[] }) => (
  <div>
    <h3 className="mb-3 font-mono text-xs text-muted">{title}</h3>
    <ul>
      {items.map(item => (
        <li key={item} className="border-t border-line py-2 text-sm text-[#b8bfce]">
          {item}
        </li>
      ))}
    </ul>
  </div>
)

export const PhotoPicker = ({ dialogRef, onPick }: PhotoPickerProps) => {
  const inputRef = useRef<HTMLInputElement>(null)

  const close = () => dialogRef.current?.close()

  const pick = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''

    if (!file) return

    close()
    onPick(file)
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="picker-title"
      onClick={event => event.target === event.currentTarget && close()}
      className="m-auto max-h-[92vh] w-[min(860px,94vw)] overflow-y-auto border border-[#27304a] bg-[#070a12] p-0 text-ink backdrop:bg-night/85"
    >
      <div className="p-6 md:p-9">
        <div className="mb-5 flex items-baseline justify-between">
          <h2 id="picker-title" className="text-[clamp(28px,3.4vw,44px)] leading-none font-medium tracking-tight">
            Escolha a foto.
          </h2>
          <button type="button" onClick={close} className="text-muted transition-colors hover:text-ink">
            Fechar
          </button>
        </div>

        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="flex w-full flex-col gap-1.5 border border-dashed border-accent px-5 py-8 text-center transition-colors hover:bg-accent/10"
        >
          <span className="text-xl font-medium">Selecionar arquivo</span>
          <span className="text-sm text-muted">ou arraste a foto para qualquer lugar da página</span>
        </button>
        <input ref={inputRef} type="file" accept="image/*" onChange={pick} className="sr-only" tabIndex={-1} />

        <div className="mt-8 grid gap-x-8 gap-y-6 md:grid-cols-2">
          <List title="Para o melhor resultado" items={GOOD} />
          <List title="Limites técnicos" items={LIMITS} />
        </div>
      </div>
    </dialog>
  )
}
