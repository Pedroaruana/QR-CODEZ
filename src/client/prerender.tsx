import { renderToString } from 'react-dom/server'
import { StaticRouter } from 'react-router'
import { App } from './app'
import { QUESTIONS } from './lib/questions'
import { fillPage, jsonLd, robotsTxt, sitemapXml } from './lib/seo/head'
import { PAGES, type Page } from './lib/seo/pages'

const structuredData = (page: Page) => {
  if (page.path !== '/') return ''

  return jsonLd({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebApplication',
        name: 'QR-CODEZ',
        description: page.description,
        applicationCategory: 'MultimediaApplication',
        operatingSystem: 'Web',
        inLanguage: 'pt-BR',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'BRL' },
      },
      {
        '@type': 'FAQPage',
        mainEntity: QUESTIONS.map(({ question, answer }) => ({
          '@type': 'Question',
          name: question,
          acceptedAnswer: { '@type': 'Answer', text: answer },
        })),
      },
    ],
  })
}

// the files the build writes over dist/client, by name
export const prerender = (template: string, siteUrl: string) => {
  const files: Record<string, string> = { 'robots.txt': robotsTxt(siteUrl) }

  if (siteUrl) files['sitemap.xml'] = sitemapXml(PAGES, siteUrl)

  for (const page of PAGES) {
    const body = renderToString(
      <StaticRouter location={page.path}>
        <App />
      </StaticRouter>,
    )
    // "como-funciona.html" answers /como-funciona without a redirect
    const name = page.path === '/' ? 'index.html' : `${page.path.slice(1)}.html`

    files[name] = fillPage(template, page, body, siteUrl, structuredData(page))
  }

  return files
}
