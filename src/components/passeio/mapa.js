// Mapa do passeio desenhado em canvas, sem servidor de mapas. Ruas, prédios e litoral: © colaboradores do OpenStreetMap e
// Overture Maps Foundation. Relevo: Terrain Tiles (AWS Open Data). Os desenhos dos monumentos são originais da DUCAI.
const INK = '#4a3320'
function P(c, pts, fill, st, w) {
  c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath()
  if (fill) { c.fillStyle = fill; c.fill() }
  if (st !== 0) { c.strokeStyle = st || INK; c.lineWidth = w || 1.2; c.stroke() }
}
const R = (c, x, y, w, h, f) => P(c, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], f)
function cruz(c, x, y) { c.strokeStyle = INK; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 9); c.moveTo(x - 3, y - 6); c.lineTo(x + 3, y - 6); c.stroke() }
function janelas(c, x, y, n, g, w, h) { for (let i = 0; i < n; i++) { c.fillStyle = '#35607a'; c.beginPath(); c.moveTo(x + i * g, y + h); c.lineTo(x + i * g, y + w / 2); c.arc(x + i * g + w / 2, y + w / 2, w / 2, Math.PI, 0); c.lineTo(x + i * g + w, y + h); c.fill() } }
const ARTE = {
  church(c) { R(c, -16, -24, 26, 24, '#f6efe0'); P(c, [[-19, -24], [-3, -38], [13, -24]], '#b0502f'); R(c, 10, -40, 13, 40, '#f6efe0'); P(c, [[8, -40], [16.5, -52], [25, -40]], '#b0502f'); cruz(c, 16.5, -52); cruz(c, -3, -38); R(c, -7, -12, 8, 12, '#2f5f86'); janelas(c, -12, -21, 2, 12, 5, 7); janelas(c, 13, -33, 1, 0, 6, 9) },
  penha(c) { P(c, [[-42, 8], [-28, -18], [-16, -22], [-6, -34], [14, -32], [26, -16], [42, 8]], '#8c7a5c'); P(c, [[-42, 8], [-30, -6], [-20, 0], [-8, -12], [4, 0], [20, -8], [42, 8]], '#5f7d45'); R(c, -10, -50, 26, 18, '#f6efe0'); P(c, [[-12, -50], [3, -60], [18, -50]], '#b0502f'); R(c, 16, -58, 9, 26, '#f6efe0'); P(c, [[14, -58], [20.5, -66], [27, -58]], '#b0502f'); cruz(c, 20.5, -66); janelas(c, -6, -46, 4, 6, 3, 7) },
  palace(c) { R(c, -30, -28, 60, 28, '#e9c873'); P(c, [[-32, -28], [-26, -36], [26, -36], [32, -28]], '#a9583a'); P(c, [[-11, -28], [0, -40], [11, -28]], '#f6efe0'); janelas(c, -26, -23, 7, 8, 4, 8); janelas(c, -26, -11, 7, 8, 4, 9) },
  hotel(c) { R(c, -32, -26, 64, 26, '#f4ead2'); R(c, -9, -36, 18, 36, '#f4ead2'); P(c, [[-34, -26], [-32, -31], [-9, -31], [-9, -26]], '#b0502f'); P(c, [[9, -26], [9, -31], [32, -31], [34, -26]], '#b0502f'); P(c, [[-12, -36], [0, -44], [12, -36]], '#b0502f'); janelas(c, -28, -22, 3, 6, 3, 6); janelas(c, 13, -22, 3, 6, 3, 6); janelas(c, -28, -11, 3, 6, 3, 7); janelas(c, 13, -11, 3, 6, 3, 7); janelas(c, -6, -31, 2, 8, 4, 7); R(c, -4, -13, 8, 13, '#6b3f26') },
  ruins(c) { P(c, [[-24, 0], [-24, -30], [-19, -27], [-15, -33], [-10, -22], [-10, 0]], '#b9a98c'); P(c, [[8, 0], [8, -20], [13, -26], [17, -18], [24, -23], [24, 0]], '#b9a98c'); janelas(c, -20, -20, 1, 0, 6, 11); R(c, -8, -6, 14, 6, '#a89678') },
  ship(c) { P(c, [[-24, -4], [24, -4], [15, 7], [-17, 7]], '#7a4a2a'); c.strokeStyle = INK; c.beginPath(); c.moveTo(-6, -4); c.lineTo(-6, -36); c.moveTo(10, -4); c.lineTo(10, -28); c.stroke(); P(c, [[-6, -34], [9, -22], [-6, -10]], '#f6efe0'); P(c, [[10, -26], [21, -17], [10, -8]], '#f6efe0') },
}
function arte(c, k, x, y, s) { c.save(); c.translate(x, y); c.scale(s, s); ARTE[k](c); c.restore() }
function faixa(c, t, sub, x, y, f) {
  c.save(); c.translate(x, y); c.scale(f, f); c.font = '700 19px Georgia,serif'; c.textAlign = 'center'
  const w = c.measureText(t).width / 2 + 12
  P(c, [[-w - 12, -13], [-w, -13], [-w, 13], [-w - 12, 13], [-w - 4, 0]], '#c9a86a'); P(c, [[w + 12, -13], [w, -13], [w, 13], [w + 12, 13], [w + 4, 0]], '#c9a86a'); R(c, -w, -14, 2 * w, 28, '#f3e2b8')
  c.fillStyle = INK; c.fillText(t, 0, 6)
  if (sub) { c.font = 'italic 12px Georgia,serif'; c.lineWidth = 3; c.strokeStyle = '#f3e2b8'; c.strokeText(sub, 0, 29); c.fillText(sub, 0, 29) }
  c.restore()
}
const CIDADES = [['Vitória', 'em breve', 'palace'], ['Vila Velha', 'em breve', 'penha'], ['Guarapari', 'toque para entrar', 'church'], ['Anchieta', 'em breve', 'church']]

export function criarMapa(cv, { es, cidade, fundo }, desenhos, { aoEntrar, aoPonto }) {
  const c = cv.getContext('2d')
  let W = 1, H = 1, modo = 'es', v = { x: 500, y: 600, z: 1 }, andando = null, quadro = 0, vivo = true, arrasto = null
  const S = (x, y) => [(x - v.x) * v.z + W / 2, (y - v.y) * v.z * (modo === 'es' ? 1 : .82) + H / 2]
  const linha = (pts) => { c.beginPath(); pts.forEach((p, i) => { const q = S(p[0], p[1]); if (i) c.lineTo(...q); else c.moveTo(...q) }); c.stroke() }
  const escalaPonto = () => Math.max(.8, Math.min(v.z * 1.4, 1.7))

  function estado() {
    c.fillStyle = '#e9d6a5'; c.fillRect(0, 0, W, H)
    if (fundo.complete && fundo.naturalWidth) c.drawImage(fundo, ...S(0, 0), 1000 * v.z, 1201 * v.z)
    c.save(); c.beginPath(); c.rect(...S(0, 0), 1000 * v.z, 1201 * v.z); c.clip()
    c.lineCap = c.lineJoin = 'round'
    for (const [w, cor] of [[3.4, '#6b4a2a'], [1.8, '#fff3d0']]) { c.lineWidth = w * Math.max(.6, v.z); c.strokeStyle = cor; es.roads.forEach(linha) }
    c.restore()
    const z = Math.max(.55, Math.min(v.z, 1.6))
    c.strokeStyle = '#8a2f1d'; c.lineWidth = 3 * z; c.setLineDash([9, 7]); linha(es.city); c.setLineDash([])
    for (const p of [[860, 640], [905, 210], [700, 1070]]) arte(c, 'ship', ...S(...p), z * 1.2)
    es.city.forEach((p, i) => {
      const [nome, sub, desenho] = CIDADES[i], q = S(...p), k = z * (i < 2 ? .85 : 1.15)
      arte(c, desenho, q[0] + [-58, 6, 0, 0][i] * z, q[1] + [-6, 14, 0, 0][i] * z, k)
      faixa(c, nome, sub, q[0] + [-140, 95, 80, 72][i] * z, q[1] + [-22, 4, -6, -6][i] * z, z * .95)
    })
    faixa(c, 'ESPÍRITO SANTO', 'mapa do patrimônio', ...S(235, 110), z * 1.05)
  }

  function ruas() {
    c.fillStyle = '#efe4c8'; c.fillRect(0, 0, W, H)
    for (const aneis of cidade.water) {
      c.beginPath()
      for (const anel of aneis) { anel.forEach((a, i) => { if (i) c.lineTo(...S(...a)); else c.moveTo(...S(...a)) }); c.closePath() }
      c.fillStyle = '#8fc1c4'; c.fill('evenodd'); c.strokeStyle = '#4f8a90'; c.lineWidth = 1.5; c.stroke()
    }
    c.lineCap = c.lineJoin = 'round'
    const larga = (k) => /primary|secondary|tertiary|trunk/.test(k), pe = (k) => /foot|path|steps|pedestr/.test(k)
    for (const passo of [0, 1]) for (const [tipo, , pts] of cidade.st) {
      const w = (larga(tipo) ? 13 : pe(tipo) ? 3 : 8) * v.z
      c.lineWidth = passo ? w : w + 2.4; c.strokeStyle = passo ? (larga(tipo) ? '#f6d98c' : pe(tipo) ? '#c9a86a' : '#fffaf0') : '#b59a6a'; linha(pts)
    }
    if (andando) { c.strokeStyle = '#b0351f'; c.lineWidth = 4; c.setLineDash([3, 9]); cidade.rota.forEach(linha); c.setLineDash([]) }
    const predios = []
    for (const [h, anel] of cidade.bld) {
      const q = anel.map((a) => S(...a))
      if (q[0][0] > -60 && q[0][0] < W + 60 && q[0][1] > -60 && q[0][1] < H + 90) predios.push([h, q, Math.max(...q.map((p) => p[1]))])
    }
    for (const [h, q] of predios.sort((a, b) => a[2] - b[2])) {
      const u = h * v.z * .9, topo = q.map((p) => [p[0], p[1] - u])
      q.forEach((p, i) => { const n = (i + 1) % q.length; P(c, [p, q[n], topo[n], topo[i]], p[0] < q[n][0] ? '#c7a57c' : '#a9855f', '#7d6243', .5) })
      P(c, topo, h > 15 ? '#c96f4a' : '#dcbf96', '#7d6243', .8)
    }
    c.font = 'italic 12px Georgia,serif'; c.textAlign = 'center'
    const vistos = new Set()
    for (const [, nome, pts] of cidade.st) {
      if (!nome || vistos.has(nome) || v.z < .55) continue
      for (let i = 1; i < pts.length; i++) {
        const a = S(...pts[i - 1]), b = S(...pts[i]), len = Math.hypot(b[0] - a[0], b[1] - a[1])
        if (len <= c.measureText(nome).width + 8 || a[0] < 40 || a[0] > W - 40 || a[1] < 20 || a[1] > H - 20) continue
        vistos.add(nome)
        let g = Math.atan2(b[1] - a[1], b[0] - a[0]); if (Math.abs(g) > 1.57) g += Math.PI
        c.save(); c.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); c.rotate(g); c.lineWidth = 3; c.strokeStyle = '#fffaf0'; c.strokeText(nome, 0, 4); c.fillStyle = INK; c.fillText(nome, 0, 4); c.restore()
        break
      }
    }
    const z = escalaPonto()
    cidade.poi.forEach((p, i) => {
      const q = S(...p), y = q[1] - 6
      arte(c, desenhos[i], q[0], y, z)
      c.fillStyle = '#8a2f1d'; c.beginPath(); c.arc(q[0], y - 62 * z, 11, 0, 7); c.fill(); c.fillStyle = '#fff'; c.font = '700 13px Georgia,serif'; c.fillText(i + 1, q[0], y - 62 * z + 4)
    })
    if (andando) {
      const q = S(...andando.p), b = Math.abs(Math.sin(andando.t / 6)) * 3
      c.fillStyle = '#0003'; c.beginPath(); c.ellipse(q[0], q[1], 9, 4, 0, 0, 7); c.fill()
      c.fillStyle = '#1f5f7a'; c.fillRect(q[0] - 5, q[1] - 17 - b, 10, 14)
      c.fillStyle = '#a9714b'; c.beginPath(); c.arc(q[0], q[1] - 23 - b, 6, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke()
    }
  }
  const desenhar = () => { if (vivo) (modo === 'es' ? estado : ruas)() }

  function parar() { cancelAnimationFrame(quadro); andando = null }
  function ver(m) {
    parar(); modo = m
    v = m === 'es' ? { x: 500, y: 600, z: Math.min(W / 1000, H / 1201) } : { x: 40, y: -20, z: Math.min(W / 760, H / 1000) * 1.25 }
    desenhar()
  }
  function ajustar() {
    const r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2)
    W = r.width; H = r.height; cv.width = W * d; cv.height = H * d; c.setTransform(d, 0, 0, d, 0, 0); desenhar()
  }
  // Anda pelas ruas do ponto em que está até o ponto i (0 a 2) e avisa quando chega
  function irPara(i) {
    if (modo !== 'cidade') ver('cidade')
    const de = andando ? andando.no : 0
    let caminho = [cidade.poi[0]]
    if (i !== de) {
      const trechos = i > de ? cidade.rota.slice(de, i) : cidade.rota.slice(i, de).reverse().map((t) => [...t].reverse())
      caminho = trechos.flat()
    } else caminho = [cidade.poi[i], cidade.poi[i]]
    cancelAnimationFrame(quadro)
    andando = { no: i, p: caminho[0], t: 0, n: 0, s: 0 }
    v = { x: caminho[0][0], y: caminho[0][1], z: Math.max(v.z, 1.3) }
    const passo = () => {
      const a = caminho[andando.n], b = caminho[andando.n + 1]
      if (!b) { desenhar(); aoPonto(i); return }
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
      andando.s += 3; andando.t++
      const f = Math.min(1, andando.s / l)
      andando.p = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]
      if (f === 1) { andando.n++; andando.s = 0 }
      v.x += (andando.p[0] - v.x) * .1; v.y += (andando.p[1] - v.y) * .1
      desenhar(); quadro = requestAnimationFrame(passo)
    }
    passo()
  }
  const zoom = (f) => { v.z = Math.min(4, Math.max(.3, v.z * f)); desenhar() }

  cv.onpointerdown = (e) => { arrasto = { x: e.clientX, y: e.clientY, andou: 0 }; cv.setPointerCapture(e.pointerId) }
  cv.onpointermove = (e) => {
    if (!arrasto) return
    const dx = e.clientX - arrasto.x, dy = e.clientY - arrasto.y
    arrasto.andou += Math.abs(dx) + Math.abs(dy); v.x -= dx / v.z; v.y -= dy / v.z; arrasto.x = e.clientX; arrasto.y = e.clientY; desenhar()
  }
  cv.onpointerup = (e) => {
    if (arrasto && arrasto.andou < 8) {
      const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top
      if (modo === 'es') { const q = S(...es.city[2]); if (Math.hypot(x - q[0] - 30, y - q[1] + 20) < 90) aoEntrar() }
      else { const z = escalaPonto(); cidade.poi.forEach((p, i) => { const q = S(...p); if (Math.hypot(x - q[0], y - q[1] + 36 * z) < 36 * z) irPara(i) }) }
    }
    arrasto = null
  }
  cv.onpointercancel = () => { arrasto = null }
  fundo.onload = desenhar
  addEventListener('resize', ajustar)
  ajustar(); ver('es')
  return { ver, irPara, zoom, fim: () => { vivo = false; parar(); removeEventListener('resize', ajustar) } }
}
