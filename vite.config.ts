import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'
import { loadEnv } from 'vite'
import { newsSearch } from './server/news'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'newsapi-development-endpoint',
      configureServer(server) {
        const { NEWSAPI_KEY } = loadEnv(mode, process.cwd(), 'NEWSAPI_KEY')
        server.middlewares.use(newsSearch(NEWSAPI_KEY))
      },
    },
  ],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
  },
}))
