import { QUESTIONS } from '../../lib/questions'
import { BlockHeader } from '../block-header'
import { Reveal } from '../reveal'

export const Questions = () => (
  <Reveal className="px-10 pt-24">
    <BlockHeader title="Perguntas" />
    <dl className="grid gap-x-8 gap-y-9 md:grid-cols-2 xl:grid-cols-4">
      {QUESTIONS.map(({ question, answer }) => (
        <div key={question}>
          <dt className="mb-2 font-medium">{question}</dt>
          <dd className="text-[#b8bfce]">{answer}</dd>
        </div>
      ))}
    </dl>
  </Reveal>
)
