import { LegalPage } from '../components/legal-page'

const SECTIONS = [
  {
    heading: 'O serviço',
    text: 'O QR-CODEZ transforma uma foto em um relevo 3D e em um QR code. O código abre a própria foto, com um recado, ou um link escolhido por você. É um projeto de portfólio, oferecido sem custo e sem garantia de disponibilidade.',
  },
  {
    heading: 'O que você pode enviar',
    text: 'Envie somente fotos que você tem o direito de usar. É proibido enviar conteúdo ilegal, íntimo de outra pessoa sem consentimento, que envolva exploração de crianças, que incite violência ou ódio, ou usar o código para levar alguém a golpes e programas maliciosos.',
  },
  {
    heading: 'Remoção',
    text: 'Fotos e links que violem estes termos são removidos sem aviso. Qualquer pessoa pode denunciar uma foto pela página dela.',
  },
  {
    heading: 'Guarda',
    text: 'A foto fica guardada por 12 meses e depois é apagada. Um código que aponta para uma foto apagada deixa de funcionar.',
  },
  {
    heading: 'Responsabilidade',
    text: 'Você responde pelo que envia e pelos lugares onde publica o código. Teste a leitura antes de imprimir.',
  },
  {
    heading: 'Contato e foro',
    text: '[nome do responsável], [e-mail de contato]. Aplicam-se as leis do Brasil.',
  },
]

export const Terms = () => (
  <LegalPage
    title="Termos de uso"
    note="Versão inicial. Falta preencher o nome e o e-mail de contato."
    sections={SECTIONS}
  />
)
