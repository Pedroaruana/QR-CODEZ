import { describe, expect, it } from 'vitest'
import { fillPage, jsonLd, robotsTxt, sitemapXml } from './head'
import { PAGES } from './pages'

const TEMPLATE = `<html><head>
  <meta name="description" content="old" />
  <title>old</title>
</head><body><div id="root"></div></body></html>`

const [home, howItWorks] = PAGES

describe('fillPage', () => {
  it('puts the title, the description, the address and the text of the page in the html', () => {
    const html = fillPage(TEMPLATE, howItWorks!, '<h1>texto</h1>', 'https://qr.test')

    expect(html).toContain('<title>Como funciona | QR-CODEZ</title>')
    expect(html).toContain(`content="${howItWorks!.description}"`)
    expect(html).not.toContain('content="old"')
    expect(html).toContain('<link rel="canonical" href="https://qr.test/como-funciona" />')
    expect(html).toContain('content="https://qr.test/og.jpg"')
    expect(html).toContain('<div id="root"><h1>texto</h1></div>')
  })

  it('clears the home text on the other addresses that fall back to it', () => {
    expect(fillPage(TEMPLATE, home!, 'oi', '')).toContain("location.pathname!=='/'")
    expect(fillPage(TEMPLATE, howItWorks!, 'oi', '')).not.toContain('location.pathname')
  })

  it('leaves out the address while the site does not have one', () => {
    const html = fillPage(TEMPLATE, home!, '', '')

    expect(html).not.toContain('canonical')
    expect(html).not.toContain('og:url')
  })

  it('keeps a $ in the text and escapes what would break the html', () => {
    const page = { path: '/x', title: 'a "b" <c> & $1', description: '$&' }
    const html = fillPage(TEMPLATE, page, 'R$ 0', '')

    expect(html).toContain('<title>a &quot;b&quot; &lt;c&gt; &amp; $1</title>')
    expect(html).toContain('content="$&amp;"')
    expect(html).toContain('<div id="root">R$ 0</div>')
  })

  it('fails the build when the template changed', () => {
    expect(() => fillPage('<html></html>', home!, '', '')).toThrow()
  })
})

describe('jsonLd', () => {
  it('cannot be closed by a text inside it', () => {
    expect(jsonLd({ name: '</script>' })).not.toContain('</script><')
    expect(jsonLd({ name: '</script>' }).match(/<\/script>/g)).toHaveLength(1)
  })
})

describe('robots and sitemap', () => {
  it('keeps photos and panels out, and lists the sitemap when there is an address', () => {
    expect(robotsTxt('')).toContain('Disallow: /f/')
    expect(robotsTxt('')).toContain('Disallow: /painel/')
    expect(robotsTxt('')).not.toContain('Sitemap')
    expect(robotsTxt('https://qr.test')).toContain('Sitemap: https://qr.test/sitemap.xml')
  })

  it('lists only the public pages', () => {
    const xml = sitemapXml(PAGES, 'https://qr.test')

    expect(xml.match(/<loc>/g)).toHaveLength(PAGES.length)
    expect(xml).toContain('<loc>https://qr.test/como-funciona</loc>')
    expect(xml).not.toContain('/painel')
  })
})
