export type Page = {
  path: string
  title: string
  description: string
}

// the public pages: they are written as html at build time and go in the sitemap
export const PAGES: Page[] = [
  {
    path: '/',
    title: 'QR-CODEZ | sua foto vira código',
    description:
      'Envie uma foto: ela ganha profundidade e movimento e vira um QR code nas cores dela. Grátis e sem cadastro.',
  },
  {
    path: '/como-funciona',
    title: 'Como funciona | QR-CODEZ',
    description: 'Da foto ao código em quatro passos: profundidade, movimento e um QR code nas cores da própria foto.',
  },
  {
    path: '/codigo',
    title: 'Criar código | QR-CODEZ',
    description:
      'Crie um QR code que abre a sua foto com um recado, ou um link. O destino pode ser trocado depois de impresso.',
  },
  {
    path: '/termos',
    title: 'Termos de uso | QR-CODEZ',
    description: 'As regras para criar e compartilhar códigos no QR-CODEZ.',
  },
  {
    path: '/privacidade',
    title: 'Política de privacidade | QR-CODEZ',
    description: 'O que o QR-CODEZ guarda, por quanto tempo e como apagar. Sem rastreamento.',
  },
  {
    path: '/cookies',
    title: 'Cookies | QR-CODEZ',
    description: 'Os poucos itens que o QR-CODEZ guarda no navegador, e para quê.',
  },
]
