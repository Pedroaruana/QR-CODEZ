import { BlockHeader } from '../block-header'
import { Reveal } from '../reveal'

const SIZES = [
  { where: 'Cartão de visita', distance: '20 cm', size: '2,5 cm' },
  { where: 'Convite ou embalagem', distance: '40 cm', size: '4 cm' },
  { where: 'Cartaz', distance: '1 m', size: '10 cm' },
  { where: 'Vitrine ou fachada', distance: '3 m', size: '30 cm' },
]

export const PrintGuide = () => (
  <Reveal className="px-10 pt-24">
    <BlockHeader title="Antes de imprimir.">
      <p className="max-w-[52ch] text-muted">
        O lado do código é um décimo da distância de leitura. Teste com dois celulares.
      </p>
    </BlockHeader>
    <table className="w-full border-collapse text-left">
      <thead>
        <tr className="font-mono text-xs font-normal text-muted">
          <th className="pb-3 font-normal">Onde vai</th>
          <th className="pb-3 font-normal">Lido de</th>
          <th className="pb-3 font-normal">Lado mínimo do código</th>
        </tr>
      </thead>
      <tbody>
        {SIZES.map(({ where, distance, size }) => (
          <tr key={where} className="border-t border-line text-[clamp(16px,1.7vw,22px)]">
            <td className="py-4">{where}</td>
            <td className="py-4">{distance}</td>
            <td className="py-4 text-accent">{size}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </Reveal>
)
