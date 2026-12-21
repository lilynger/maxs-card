import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  base: './', // relative Pfade: läuft lokal und auf GitHub Pages (/maxs-card/)
  plugins: [vue()],
  server: { host: true, port: 8080 },
  preview: { host: true, port: 8080 },
})
