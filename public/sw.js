// DUCAI: service worker simples. Páginas: rede primeiro (cópia para uso sem internet); arquivos do site: cache.
// Dados do Supabase nunca são guardados aqui.
const CACHE = 'ducai-v3'
const SALA = 'ducai-sala' // conteúdo da Sala sem internet: não é apagado na troca de versão
const ATUAIS = [] // arquivos de /assets/ desta versão (preenchido na publicação, em vite.config.js)
// Apaga do aparelho o código de versões antigas, que se acumulava a cada atualização
const limpar = () => caches.open(CACHE).then(async (c) => {
  if (!ATUAIS.length) return
  const atuais = new Set(ATUAIS)
  for (const req of await c.keys()) { const p = new URL(req.url).pathname; if (p.startsWith('/assets/') && !atuais.has(p)) await c.delete(req) }
})
// Durante a troca de versão, o servidor pode devolver a página inicial (HTML) no lugar de um arquivo que ainda não chegou.
// Essa resposta nunca é guardada: o arquivo é pedido de novo, por fora de qualquer cópia antiga.
// Só uma página (HTML) pode ser guardada como página inicial: abrir uma imagem pelo endereço não a substitui
const certa = (r) => r.ok && (r.headers.get('content-type') || '').includes('text/html')
const certo = (r) => r.ok && !(r.headers.get('content-type') || '').includes('text/html')
async function arquivo(req) {
  let r = await fetch(req)
  if (!certo(r)) {
    const n = await fetch(new URL(req.url).pathname + '?novo=' + Date.now(), { cache: 'no-store' })
    if (!certo(n)) return r
    r = new Response(n.body, { status: 200, headers: n.headers })
  }
  const c = r.clone()
  caches.open(CACHE).then((x) => x.put(req, c))
  return r
}
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['/', '/icone-192.png', '/logo-horizontal.jpg']))) })
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== SALA).map((k) => caches.delete(k)))).then(limpar).then(() => self.clients.claim())))
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url)
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/agenda/')) return
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).then((r) => { if (certa(r)) { const copia = r.clone(); caches.open(CACHE).then((c) => c.put('/', copia)) } return r }).catch(() => caches.match('/', { ignoreVary: true })))
    return
  }
  if (/\.(js|css|png|jpg|webp|svg)$/.test(u.pathname)) {
    const guardado = caches.match(e.request, { ignoreVary: true })
    e.respondWith(guardado.then((hit) => hit || arquivo(e.request)))
    // Imagens podem ser trocadas com o mesmo nome: entrega a guardada e confere por trás. O prazo do navegador evita tráfego.
    if (!u.pathname.startsWith('/assets/')) e.waitUntil(guardado.then((hit) => hit && arquivo(e.request)).catch(() => {}))
  }
})
