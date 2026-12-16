import type { PALETTES } from '../../lib/qr/palette'
import type { Shape } from '../../lib/qr/render'

export type ColorChoice = 'photo' | keyof typeof PALETTES

type CodeOptionsProps = {
  shape: Shape
  color: ColorChoice
  photoColor: string | null
  onShape: (shape: Shape) => void
  onColor: (color: ColorChoice) => void
}

const SHAPES: { value: Shape; label: string; icon: string }[] = [
  { value: 'square', label: 'Quadrados', icon: '' },
  { value: 'dot', label: 'Redondos', icon: 'rounded-full' },
]

const COLORS: { value: ColorChoice; label: string; swatch: string }[] = [
  { value: 'photo', label: 'Da foto', swatch: '' },
  { value: 'ink', label: 'Azul tinta', swatch: '#0d142b' },
  { value: 'forest', label: 'Mata', swatch: '#123321' },
  { value: 'ember', label: 'Brasa', swatch: '#73170f' },
  { value: 'graphite', label: 'Grafite', swatch: '#121214' },
]

const labelClass = 'mt-6 mb-2 font-mono text-xs text-muted'

export const CodeOptions = ({ shape, color, photoColor, onShape, onColor }: CodeOptionsProps) => (
  <>
    <p className={labelClass}>Formato dos pontos</p>
    <div role="group" aria-label="Formato dos pontos" className="grid grid-cols-2 gap-3">
      {SHAPES.map(({ value, label, icon }) => (
        <button
          key={value}
          type="button"
          aria-pressed={shape === value}
          onClick={() => onShape(value)}
          className="flex items-center gap-3.5 rounded-xs border border-line px-5 py-3.5 text-[17px] aria-pressed:border-accent aria-pressed:bg-accent/10"
        >
          <i aria-hidden="true" className={`size-4.5 bg-current ${icon}`} />
          {label}
        </button>
      ))}
    </div>

    <p className={labelClass}>Cor</p>
    <div role="group" aria-label="Cor do código" className="grid grid-cols-5 gap-2">
      {COLORS.map(({ value, label, swatch }) => (
        <button
          key={value}
          type="button"
          aria-pressed={color === value}
          disabled={value === 'photo' && !photoColor}
          onClick={() => onColor(value)}
          className="group flex flex-col items-center gap-2.5 text-sm text-muted aria-pressed:text-ink disabled:opacity-40"
        >
          <i
            aria-hidden="true"
            className="size-13 rounded-full border-3 border-[#dfe4f2] group-aria-pressed:ring-4 group-aria-pressed:ring-accent"
            style={{ background: value === 'photo' ? (photoColor ?? 'transparent') : swatch }}
          />
          {label}
        </button>
      ))}
    </div>
  </>
)
