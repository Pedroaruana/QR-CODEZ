import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createServer, loadEnv } from 'vite'

const OUT = join('dist', 'client')

const siteUrl = (loadEnv('production', process.cwd(), 'VITE_').VITE_SITE_URL ?? '').replace(/\/+$/, '')

if (!siteUrl) console.warn('VITE_SITE_URL is not set: the pages go without canonical address and without sitemap')

// only to load the app from the typescript sources, without the plugins of the dev server
const vite = await createServer({
  configFile: false,
  appType: 'custom',
  logLevel: 'error',
  server: { middlewareMode: true, hmr: false, ws: false },
})

try {
  const { prerender } = (await vite.ssrLoadModule('/src/client/prerender.tsx')) as {
    prerender: (template: string, siteUrl: string) => Record<string, string>
  }
  const files = prerender(readFileSync(join(OUT, 'index.html'), 'utf8'), siteUrl)

  for (const [name, content] of Object.entries(files)) writeFileSync(join(OUT, name), content)

  console.log(`prerendered: ${Object.keys(files).join(', ')}`)
} finally {
  await vite.close()
}
