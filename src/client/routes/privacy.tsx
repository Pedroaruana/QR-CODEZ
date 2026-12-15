import { LegalPage } from '../components/legal-page'

const SECTIONS = [
  {
    heading: 'O que acontece no seu navegador',
    text: 'O relevo 3D, o cálculo de profundidade e o recorte são feitos no seu aparelho. Enquanto você não pedir um código que abra a foto, ela não sai dele.',
  },
  {
    heading: 'O que guardamos',
    text: 'Ao gerar um código que abre a foto, guardamos a imagem sem os dados de localização e de câmera, o recado, o destino que você escolher e a contagem de leituras por dia, sem identificar quem leu. Os registros técnicos de erro guardam só um identificador da requisição, sem endereço IP.',
  },
  {
    heading: 'Para quê',
    text: 'Para mostrar a foto a quem ler o código, evitar abuso e corrigir falhas. Não vendemos dados, não treinamos modelos com as suas fotos e não exibimos anúncios.',
  },
  {
    heading: 'Por quanto tempo',
    text: 'As fotos ficam guardadas por 12 meses. Você pode apagar antes, pelo painel do código.',
  },
  {
    heading: 'Quem processa',
    text: 'A hospedagem e o armazenamento ficam na Cloudflare, que pode processar dados fora do Brasil e vê o endereço IP para entregar as páginas, como qualquer hospedagem.',
  },
  {
    heading: 'Seus direitos',
    text: 'Pela LGPD você pode pedir acesso, correção e exclusão dos seus dados. Escreva para [e-mail de contato].',
  },
  {
    heading: 'Quem vê a foto',
    text: 'Qualquer pessoa com o código ou o endereço consegue abrir a foto. Não envie o que precisa ficar em segredo.',
  },
]

export const Privacy = () => (
  <LegalPage
    title="Política de privacidade"
    note="Versão inicial. Falta preencher o e-mail de contato."
    sections={SECTIONS}
  />
)
