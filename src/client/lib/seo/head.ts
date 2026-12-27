import type { Page } from './pages'

const escape = (value: string) =>
  value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')

// the home file also answers the addresses that have no file of their own, so it must not flash there
const HOME_ONLY = `<script>if(location.pathname!=='/')document.getElementById('root').textContent=''</script>`

// structured data is json inside a script, a < in a text would close the tag
export const jsonLd = (data: object) =>
  `<script type="application/ld+json">${JSON.stringify(data).replaceAll('<', '\\u003c')}</script>`

const tags = ({ path, title, description }: Page, siteUrl: string) => [
  `<meta property="og:type" content="website" />`,
  `<meta property="og:locale" content="pt_BR" />`,
  `<meta property="og:site_name" content="QR-CODEZ" />`,
  `<meta property="og:title" content="${escape(title)}" />`,
  `<meta property="og:description" content="${escape(description)}" />`,
  `<meta property="og:image" content="${siteUrl}/og.jpg" />`,
  `<meta name="twitter:card" content="summary_large_image" />`,
  // without the real address it is better to say nothing than to point somewhere wrong
  ...(siteUrl
    ? [`<link rel="canonical" href="${siteUrl}${path}" />`, `<meta property="og:url" content="${siteUrl}${path}" />`]
    : []),
]

export const fillPage = (template: string, page: Page, body: string, siteUrl: string, extra = '') => {
  const root = '<div id="root"></div>'

  if (!template.includes(root)) throw new Error('the html template has no empty #root to fill')

  // the replacements are functions, so a $ in the text stays as it is
  return template
    .replace(/<title>[\s\S]*?<\/title>/, () => `<title>${escape(page.title)}</title>`)
    .replace(
      /<meta\s+name="description"[\s\S]*?>/,
      () => `<meta name="description" content="${escape(page.description)}" />`,
    )
    .replace('</head>', () => `${[...tags(page, siteUrl), extra].join('\n    ')}\n  </head>`)
    .replace(root, () => `<div id="root">${body}</div>${page.path === '/' ? HOME_ONLY : ''}`)
}

export const robotsTxt = (siteUrl: string) =>
  [
    'User-agent: *',
    'Allow: /',
    // the pages with people's photos and the panels stay out of search
    'Disallow: /api/',
    'Disallow: /f/',
    'Disallow: /painel/',
    ...(siteUrl ? ['', `Sitemap: ${siteUrl}/sitemap.xml`] : []),
    '',
  ].join('\n')

export const sitemapXml = (pages: Page[], siteUrl: string) =>
  [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...pages.map(page => `  <url><loc>${escape(siteUrl + page.path)}</loc></url>`),
    '</urlset>',
    '',
  ].join('\n')
