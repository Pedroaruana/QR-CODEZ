import type { Downloads, Steps } from '../lib/photo/use-photo-pipeline'

type PrepareProgressProps = {
  steps: Steps
  downloads: Downloads
}

const LABELS = { depth: 'Profundidade', cutout: 'Recorte do assunto' } as const
const NAMES = { depth: 'profundidade', cutout: 'recorte' } as const

const share = (state: Steps['depth'], download: number) => {
  if (state === 'done' || state === 'failed') return 40
  if (state === 'active') return (download / 100) * 30

  return 0
}

export const PrepareProgress = ({ steps, downloads }: PrepareProgressProps) => {
  const percent = 20 + share(steps.depth, downloads.depth) + share(steps.cutout, downloads.cutout)
  const working = steps.depth === 'active' ? 'depth' : steps.cutout === 'active' ? 'cutout' : null
  const download = working ? downloads[working] : 0

  const text = !working
    ? 'Montando o relevo'
    : download > 0 && download < 100
      ? `Baixando o modelo de ${NAMES[working]} ${download}%`
      : working === 'depth'
        ? 'Lendo a profundidade da foto'
        : 'Recortando o assunto'

  return (
    <div className="w-full max-w-sm">
      <ol className="mb-2 flex justify-between font-mono text-xs">
        {[
          { key: 'read', label: 'Foto lida', state: 'done' as const },
          { key: 'depth', label: LABELS.depth, state: steps.depth },
          { key: 'cutout', label: LABELS.cutout, state: steps.cutout },
        ].map(({ key, label, state }) => (
          <li
            key={key}
            data-state={state}
            className="text-muted data-[state=active]:text-ink data-[state=done]:text-accent"
          >
            {label}
          </li>
        ))}
      </ol>
      <div className="h-px bg-line">
        <div className="h-px bg-accent transition-[width] duration-700" style={{ width: `${percent}%` }} />
      </div>
      <p role="status" className="mt-2 min-h-5 text-center font-mono text-xs text-muted">
        {text}
      </p>
    </div>
  )
}
