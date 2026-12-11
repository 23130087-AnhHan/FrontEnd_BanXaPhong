import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const proxy = {
  '/api/data': { target: 'http://127.0.0.1:3001', rewrite: (path) => path.replace(/^\/api\/data/, '') },
  '/api/payments': 'http://127.0.0.1:3002',
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy,
  },
  preview: {
    proxy,
  },
})
