import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'

// Grava no service worker a lista dos arquivos desta versão, para o aparelho apagar os antigos
const listaNoSw = () => ({ name: 'lista-no-sw', apply: 'build', closeBundle() {
  const atuais = readdirSync('dist/assets').map((f) => '/assets/' + f)
  writeFileSync('dist/sw.js', readFileSync('dist/sw.js', 'utf8').replace('const ATUAIS = []', 'const ATUAIS = ' + JSON.stringify(atuais)))
} })
// Bibliotecas grandes em arquivos separados (ficam no cache do navegador entre atualizações)
export default defineConfig({
  plugins: [react(), listaNoSw()],
  build: { rollupOptions: { output: { manualChunks(id) {
    if (id.includes('node_modules/@supabase')) return 'supabase'
    if (id.includes('node_modules/react') || id.includes('node_modules/scheduler')) return 'react'
    if (id.includes('node_modules/jsqr')) return 'jsqr'
    if (id.includes('node_modules/maplibre-gl') && id.endsWith('.mjs') && !id.includes('worker')) return 'maplibre'
    if (id.includes('node_modules/three')) return 'three'
  } } } },
})
