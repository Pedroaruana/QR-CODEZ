import { BlockHeader } from '../block-header'
import { Reveal } from '../reveal'

const QUESTIONS = [
  {
    question: 'A minha foto é enviada para algum lugar?',
    answer: 'Só quando você pede um código que abre a própria foto. O efeito 3D é calculado no seu aparelho.',
  },
  {
    question: 'Posso trocar o destino depois de imprimir?',
    answer: 'Pode. O código aponta para um endereço fixo, e o que ele abre você muda no painel.',
  },
  {
    question: 'O que o contador guarda?',
    answer: 'A quantidade de aberturas por dia e a hora da última. Não guarda quem abriu.',
  },
  {
    question: 'Funciona em qualquer celular?',
    answer: 'Em qualquer câmera que leia QR code. Teste a leitura antes de imprimir.',
  },
  {
    question: 'Que foto fica melhor?',
    answer: 'Uma com um assunto claro, boa luz e fundo diferente dele.',
  },
  {
    question: 'Posso apagar a foto depois?',
    answer: 'Pode. O código que apontava para ela deixa de funcionar.',
  },
  {
    question: 'Preciso instalar alguma coisa?',
    answer: 'Não. Criar e ler o código acontece no navegador e na câmera.',
  },
  {
    question: 'Quanto custa?',
    answer: 'Nada. É um projeto de portfólio.',
  },
]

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
