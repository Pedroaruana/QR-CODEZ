import { LegalPage } from '../components/legal-page'

const SECTIONS = [
  {
    text: 'Não usamos cookies de publicidade nem de rastreamento.',
  },
  {
    heading: 'O que fica no seu navegador',
    text: 'Um registro de que você leu o aviso de cookies e a cópia dos modelos de profundidade e de recorte, para não baixá-los de novo. Os dois podem ser apagados nas configurações do navegador.',
  },
  {
    heading: 'Segurança',
    text: 'No envio de fotos, um cookie estritamente necessário da Cloudflare pode ser usado para barrar robôs.',
  },
]

export const Cookies = () => <LegalPage title="Cookies" note="Versão inicial." sections={SECTIONS} />
