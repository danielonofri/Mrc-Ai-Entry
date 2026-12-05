import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

export default defineConfig({
  base: '/inventario/mrc-ai-entry/',
  plugins: [react()],
  server: {
    host: true,
    port: 5174,
    strictPort: true,
    hmr: false,
    ws: false,
    https: {
      pfx: readFileSync(join(process.env.USERPROFILE!, 'HttpsNotebook', 'HttpsNotebook.pfx')),
      passphrase: process.env.HTTPS_CERT_PASSWORD
    },
    proxy: {
      '/inventario/mrc-ai-entry/api': {
        target: 'https://localhost',
        changeOrigin: true,
        secure: false,
        rewrite: path => path.replace(
          '/inventario/mrc-ai-entry/api',
          '/MRC307/mrc307comprasinventarios/api'
        )
      }
    }
  }
})