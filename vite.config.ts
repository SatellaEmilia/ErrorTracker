import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: './',
  plugins: [
    react(),
    {
      name: 'public-totals',
      apply: 'build',
      transformIndexHtml(html) {
        return html.replace(
          /connect-src [^;]+;/,
          'connect-src https://errortracker-owner.emiliabluuu.chatgpt.site;',
        )
      },
    },
  ],
  server: { fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/private/**'] } },
  build: { outDir: 'docs' },
})
