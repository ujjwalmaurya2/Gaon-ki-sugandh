import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { pwaBuild } from './scripts/pwa-build.js'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), pwaBuild()],
})
