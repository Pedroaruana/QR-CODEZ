import { BlockHeader } from '../block-header'
import { Reveal } from '../reveal'

const USES = [
  { title: 'Convite', text: 'O código no convite abre a foto de quem convida.' },
  { title: 'Presente', text: 'Vai na embalagem. Quem recebe vê a foto de vocês e o seu recado.' },
  { title: 'Cardápio e vitrine', text: 'Leva ao seu link, nas cores do prato ou do produto.' },
  { title: 'Ensaio fotográfico', text: 'Cada cliente recebe um cartão com a prévia do próprio ensaio.' },
  { title: 'Lembrança', text: 'Um porta-retrato que cabe num cartão de visita.' },
]

export const Uses = () => (
  <Reveal className="px-10 pt-24">
    <BlockHeader title="Onde um código desses cabe." />
    <ul className="grid gap-8 md:grid-cols-3 xl:grid-cols-5">
      {USES.map(({ title, text }) => (
        <li key={title}>
          <h3 className="mb-2 text-[19px] font-medium tracking-tight">{title}</h3>
          <p className="text-[#b8bfce]">{text}</p>
        </li>
      ))}
    </ul>
  </Reveal>
)
