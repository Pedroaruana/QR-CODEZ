import { cloudflare } from '@cloudflare/vite-plugin'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss(), cloudflare()],
  worker: { format: 'es' },
  // file changes inside a docker volume on windows and mac only show up by polling
  server: { watch: process.env.USE_POLLING ? { usePolling: true } : undefined },
})
