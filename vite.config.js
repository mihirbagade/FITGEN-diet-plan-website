import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Local development: forward serverless function calls to `npm run dev:functions` (port 9999).
    // In production, Netlify serves /.netlify/functions/* itself, so this only affects local dev.
    proxy: {
      '/.netlify/functions': { target: 'http://localhost:9999', changeOrigin: true },
    },
  },
})
