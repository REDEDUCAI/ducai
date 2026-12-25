import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
// Bibliotecas grandes em arquivos separados (ficam no cache do navegador entre atualizações)
export default defineConfig({
  plugins: [react()],
  build: { rollupOptions: { output: { manualChunks(id) {
    if (id.includes('node_modules/@supabase')) return 'supabase'
    if (id.includes('node_modules/react') || id.includes('node_modules/scheduler')) return 'react'
    if (id.includes('node_modules/jsqr')) return 'jsqr'
    if (id.includes('node_modules/maplibre-gl') && id.endsWith('.mjs') && !id.includes('worker')) return 'maplibre'
    if (id.includes('node_modules/three')) return 'three'
  } } } },
})
