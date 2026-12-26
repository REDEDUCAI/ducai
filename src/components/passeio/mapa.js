import { comprimento, distancias, longe, tempo, meio } from '../../lib/passeio'
import { VIAJANTES } from './viajantes'
// Mapa do passeio desenhado em canvas, sem servidor de mapas. Ruas, prédios e litoral: © colaboradores do OpenStreetMap e
// Overture Maps Foundation. Relevo: Terrain Tiles (AWS Open Data). Municípios: IBGE. Ilustrações originais da DUCAI.
import { url, NOMES } from './desenhos.js'

const INK = '#4a3320'
const area = (r) => Math.abs(r.reduce((t, [x, y], i) => { const [a, b] = r[(i + 1) % r.length]; return t + x * b - a * y }, 0))
function P(c, pts, fill, st, w) {
  c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath()
  if (fill) { c.fillStyle = fill; c.fill() }
  if (st) { c.strokeStyle = st; c.lineWidth = w || 1; c.stroke() }
}
function faixa(c, t, sub, x, y, f, [papel, ponta, tinta] = ['#f6e7c1', '#b8955a', INK]) {
  c.save(); c.translate(x, y); c.scale(f, f); c.font = '700 17px Georgia,serif'; c.textAlign = 'center'
  const w = c.measureText(t).width / 2 + 14
  c.shadowColor = '#0005'; c.shadowBlur = 6; c.shadowOffsetY = 3
  for (const d of [-1, 1]) P(c, [[d * (w - 4), -7], [d * (w + 18), -7], [d * (w + 10), 6], [d * (w + 18), 19], [d * (w - 4), 19]], ponta, tinta)
  P(c, [[-w, -13], [w, -13], [w, 13], [-w, 13]], papel, tinta, 1.3)
  c.shadowColor = 'transparent'; c.strokeStyle = ponta; c.lineWidth = .8; c.strokeRect(-w + 3, -10, 2 * w - 6, 20)
  c.fillStyle = tinta; c.fillText(t, 0, 6)
  if (sub) { c.font = 'italic 12px Georgia,serif'; c.lineWidth = 3; c.strokeStyle = papel; c.strokeText(sub, 0, 31); c.fillText(sub, 0, 31) }
  c.restore()
  return [x - (w + 18) * f, y - 13 * f, x + (w + 18) * f, y + (sub ? 38 : 19) * f]
}
// caminho a pé: verde com borda clara, para não se confundir com os telhados
function trilha(c, desenhar, larg, traco) {
  c.lineCap = 'round'
  for (const [cor, w] of [['#ffffff', larg + 3.5], ['#0b7a38', larg]]) { c.strokeStyle = cor; c.lineWidth = w; c.setLineDash(traco); desenhar() }
  c.setLineDash([])
}
function rosa(c, x, y, z) {
  c.save(); c.translate(x, y); c.scale(z, z); c.strokeStyle = INK
  for (const r of [34, 30]) { c.beginPath(); c.arc(0, 0, r, 0, 7); c.lineWidth = r === 34 ? 1.5 : .7; c.stroke() }
  for (let i = 0; i < 32; i++) { c.rotate(Math.PI / 16); c.beginPath(); c.moveTo(0, -30); c.lineTo(0, -34); c.stroke() }
  for (const [n, comp, giro] of [[4, 30, Math.PI / 4], [4, 52, 0]]) {
    c.save(); c.rotate(giro)
    for (let i = 0; i < n; i++) { c.rotate(Math.PI / 2); P(c, [[0, -comp], [8, -8], [0, 0]], '#8a2f1d', INK); P(c, [[0, -comp], [-8, -8], [0, 0]], '#f6e7c1', INK) }
    c.restore()
  }
  c.fillStyle = INK; c.font = '700 15px Georgia,serif'; c.textAlign = 'center'; c.fillText('N', 0, -58); c.restore()
}

// as trilhas das praias (por região) usam o mesmo mapa, cores e personagem
// Anchieta usa os mesmos temas, cores e viajantes de Guarapari
const base = (n = '') => n.replace(/^anchieta/, 'guarapari').replace(/(-praias)-.*/, '$1')
const CIDADES = [['Vitória', 'em breve'], ['Vila Velha', 'em breve'], ['Guarapari', 'toque para entrar'], ['Anchieta', 'toque para entrar']]
const COM_PASSEIO = ['Guarapari', 'Anchieta']
const REGIOES_ANCHIETA = { sul: 'Praias Sul: Iriri', centro: 'Praias Centro', norte: 'Praias Norte: Ubu e Mãe-Bá' }
const REGIOES = { sul: 'Praias Sul', centro: 'Praias Centro', pescaria: 'Norte 1: Pescaria e Cerca', norte: 'Norte 2: Adventistas e Perocão', setiba: 'Norte 3: Setiba e Caraís' }
const curto = (n) => n.replace(/ \(.*\)/, '').replace(/^(Praia|Prainha) (d[aeo]s? )?/, '')
// Cada trilha tem o seu mapa do Estado: desenhos das cidades, cores, título e o que aparece no mar
const TEMAS = {
  guarapari: { titulo: 'mapa do patrimônio capixaba', cidades: ['palacio', 'penha', 'igreja', 'santuario'], mar: ['navio', 'navio', 'navio'], tintas: [], fita: ['#f6e7c1', '#b8955a', INK] },
  'guarapari-natureza': { titulo: 'mapa dos patrimônios naturais', cidades: ['mangue', 'morro', 'tartaruga', 'garca'], mar: ['tartaruga', 'peixes', 'peixes'], tintas: [['soft-light', '#1f8a2e', .85], ['multiply', '#8fcf7a', .35]], fita: ['#eef3d2', '#5f8a3c', '#23421c'] },
  'guarapari-praias': { titulo: 'mapa das praias', cidades: ['jangada', 'farol', 'guardasol', 'praia'], mar: ['veleiro', 'peixes', 'veleiro'], tintas: [['soft-light', '#ffb347', .75], ['overlay', '#19c3d6', .28]], fita: ['#fff3d6', '#2f9fb3', '#0f4d5c'] },
}
// posição do desenho e da faixa de cada cidade em relação ao seu ponto, para não se cobrirem
const DESVIO = [[-55, -25, -150, -20], [65, 5, 150, 10], [-5, -5, 115, 5], [-5, -5, 115, 25]]

export function criarMapa(cv, { es, cidade, fundo, personagem, nomes = [] }, desenhos, { aoEntrar, aoPonto, aoVer, aoMunicipio }) {
  const c = cv.getContext('2d')
  const tema = TEMAS[base(personagem)] || TEMAS.guarapari
  const muitos = cidade.poi.length > 6 ? .6 : 1
  const praia = base(personagem) === 'guarapari-praias'
  const MAR = praia ? '#3f9fb5' : '#84b6b6'
  const urbano = !praia && !cidade.areas // mapa de ruas (centro): fundo claro e casario suave
  const emSelos = urbano || (!praia && !!cidade.junto) // pontos juntos: cada um num selo redondo, sem sobreposição
  const raio = () => (W < 600 ? 26 : 40)
  let W = 1, H = 1, dpr = 1, modo = 'es', v = { x: 0, y: 0, z: 1 }, andando = null, quadro = 0, vivo = true, camada = null
  const dedos = new Map(); let arrasto = null
  const img = {}
  for (const n of NOMES) { img[n] = new Image(); img[n].onload = () => pedir(); img[n].src = url(n) }
  // desenha a ilustração apoiada no ponto (x, y), com a largura dada
  const figura = (n, x, y, larg) => {
    const i = img[n], alt = i.naturalWidth ? larg * i.naturalHeight / i.naturalWidth : larg * .8
    if (i.complete && i.naturalWidth) c.drawImage(i, x - larg / 2, y - alt, larg, alt)
    return [x - larg / 2, y - alt, x + larg / 2, y]
  }
  let areas = [] // onde cada cidade foi desenhada: desenho, faixa e ponto respondem ao toque
  const achatar = () => (modo === 'es' ? 1 : .82)
  const S = (x, y) => [(x - v.x) * v.z + W / 2, (y - v.y) * v.z * achatar() + H / 2]
  const caminho = (g, pts) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))) }
  const minimo = () => (modo === 'es' ? Math.max(W / es.w, H / es.h) : W < 600 && cidade.areas ? .06 : praia ? .3 : cidade.areas ? Math.min(.45, W / 2600) : Math.min(Math.max(W / 1500, H / 1500), .7))
  const zPonto = () => Math.max(.55, Math.min(v.z * .8, 1.7)) * (W < 600 ? .75 : 1)
  const largPonto = (i) => (desenhos[i] === 'radium' ? 170 : desenhos[i] === 'poco' ? 90 : 115) * zPonto() * muitos * (/^(quilombo|tambor|farinha)$/.test(desenhos[i]) ? 1.6 : cidade.serra ? 1.25 : 1)

  function prender() {
    v.z = Math.min(modo === 'es' ? 2.6 : 3.2, Math.max(minimo(), v.z))
    if (modo !== 'es') return
    const mx = W / 2 / v.z, my = H / 2 / v.z
    v.x = Math.min(es.w - mx, Math.max(mx, v.x)); v.y = Math.min(es.h - my, Math.max(my, v.y))
  }

  function estado() {
    prender()
    c.fillStyle = '#7aa0a2'; c.fillRect(0, 0, W, H)
    if (fundo.complete && fundo.naturalWidth) c.drawImage(fundo, ...S(0, 0), es.w * v.z, es.h * v.z)
    for (const [modoCor, cor, forca] of tema.tintas) { c.globalCompositeOperation = modoCor; c.globalAlpha = forca; c.fillStyle = cor; c.fillRect(0, 0, W, H) }
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1
    c.lineCap = c.lineJoin = 'round'
    for (const m of es.mun) { caminho(c, m.l.map((p) => S(...p))); c.strokeStyle = '#6b4a2a88'; c.lineWidth = .9; c.setLineDash([4, 3]); c.stroke() }
    c.setLineDash([])
    for (const [w, cor] of [[2.8, '#7a5530'], [1.4, '#fff1c9']]) { c.lineWidth = w * Math.max(.7, Math.min(v.z, 1.5)); c.strokeStyle = cor; for (const r of es.roads) { caminho(c, r.map((p) => S(...p))); c.stroke() } }
    const z = Math.max(.6, Math.min(v.z, 1.5)) * (W < 600 ? .8 : 1)
    trilha(c, () => { caminho(c, es.city.map((p) => S(...p))); c.stroke() }, 3.5 * z, [9, 9])
    c.textAlign = 'center'
    for (const m of es.mun) {
      if (CIDADES.some((x) => x[0] === m.n)) continue
      const q = S(...m.c)
      if (q[0] < -40 || q[0] > W + 40 || q[1] < -20 || q[1] > H + 20) continue
      c.fillStyle = m.t || m.m ? '#8a2f1d' : '#f6e7c1'; c.strokeStyle = INK; c.lineWidth = 1; c.beginPath(); c.arc(q[0], q[1], m.t || m.m ? 4.5 : 3, 0, 7); c.fill(); c.stroke()
      if (v.z > .8) { c.font = 'italic 12px Georgia,serif'; c.lineWidth = 3; c.strokeStyle = '#f3e2b8cc'; c.strokeText(m.n, q[0], q[1] - 8); c.fillStyle = INK; c.fillText(m.n, q[0], q[1] - 8) }
    }
    const [vx, vy] = es.city[2]
    for (const [i, [dx, dy, k]] of [[300, 90, 1], [260, -330, .8], [200, 340, .9]].entries()) figura(tema.mar[i], ...S(vx + dx, vy + dy), 70 * z * k)
    areas = []
    es.city.forEach((p, i) => {
      const [nome, sub] = CIDADES[i], d = tema.cidades[i], q = S(...p), [ax, ay, bx, by] = DESVIO[i]
      c.globalAlpha = sub === 'em breve' ? .72 : 1 // sem passeio: apagada, não parece botão
      areas.push([nome, figura(d, q[0] + ax * z, q[1] + ay * z, (i === 2 ? 110 : 92) * z)],
        [nome, faixa(c, nome, sub, q[0] + bx * z, q[1] + by * z, z * (W < 600 ? 1.3 : .95), tema.fita)] /* o banner é o botão: maior no celular */, [nome, [q[0] - 14, q[1] - 14, q[0] + 14, q[1] + 14]])
      c.fillStyle = '#8a2f1d'; c.beginPath(); c.arc(q[0], q[1], 5, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke()
      c.globalAlpha = 1
    })
    const [fx, fy] = S(vx - 330, vy - 330) // o título nunca sai cortado da tela
    faixa(c, 'ESPÍRITO SANTO', tema.titulo, Math.max(fx, 135 * z * 1.35), Math.max(fy, 24 * z), z * 1.35, tema.fita)
    rosa(c, ...S(vx + 370, vy + 250), z)
  }

  // As ruas e os prédios são desenhados uma vez só numa folha à parte; andar e arrastar só copiam a folha (fica suave)
  function preparar() {
    if (camada) return camada
    const pts = [...cidade.st.flatMap((s) => s[2]), ...cidade.bld.flatMap((b) => b[1]), ...(cidade.areas || cidade.junto ? cidade.water.flat(2) : [])]
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
    for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y) }
    x0 -= 40; y0 -= 60; x1 += 40; y1 += 40
    const k = Math.min(W < 600 ? 1.6 : 2.1, 4000 / Math.max(x1 - x0, (y1 - y0) * .82))
    const f = document.createElement('canvas'); f.width = Math.ceil((x1 - x0) * k); f.height = Math.ceil((y1 - y0) * .82 * k)
    const g = f.getContext('2d'), T = (x, y) => [(x - x0) * k, (y - y0) * .82 * k]
    g.fillStyle = praia ? '#d5e3a3' : cidade.areas ? '#cfdcA6' : '#f6efdc'; g.fillRect(0, 0, f.width, f.height)
    // grão de papel
    for (let i = 0; i < 26000; i++) { g.fillStyle = i % 2 ? '#a6854f14' : '#fffaf022'; g.fillRect((i * 7919) % f.width, (i * 104729) % f.height, 3 + (i % 5), 3 + (i % 3)) }
    const agua = () => { for (const aneis of cidade.water) { g.beginPath(); for (const anel of aneis) { anel.forEach((a, i) => (i ? g.lineTo(...T(...a)) : g.moveTo(...T(...a)))); g.closePath() } g.fill('evenodd'); g.stroke() } }
    g.lineJoin = g.lineCap = 'round'
    if (praia) marinha(g, T, k)
    else {
      g.fillStyle = '#d9c08a'; g.strokeStyle = '#e3cc95'; g.lineWidth = 26 * k; agua()
      g.fillStyle = MAR; g.strokeStyle = '#4f8288'; g.lineWidth = 2.2 * k; agua()
    }
    // parques e reservas: mancha verde com o contorno
    for (const [, aneis] of cidade.areas || []) { g.beginPath(); for (const anel of aneis) { anel.forEach((a, i) => (i ? g.lineTo(...T(...a)) : g.moveTo(...T(...a)))); g.closePath() } g.fillStyle = '#6f9a4a99'; g.fill('evenodd'); g.strokeStyle = '#3f6b35'; g.lineWidth = 1.6 * k; g.stroke() }
    const larga = (t) => /primary|secondary|tertiary|trunk/.test(t), pe = (t) => /foot|path|steps|pedestr/.test(t)
    for (const passo of [0, 1]) for (const [tipo, , linha] of cidade.st) {
      const w = (larga(tipo) ? 13 : pe(tipo) ? 3 : 8) * k * (cidade.casas ? .45 : 1) // praias: rua fina, para o casario aparecer
      g.lineWidth = passo ? w : w + 2.6 * k; g.strokeStyle = passo ? (larga(tipo) ? '#f4d285' : pe(tipo) ? '#c4a265' : '#fdf6e3') : '#a98c5a'
      caminho(g, linha.map((a) => T(...a))); g.stroke()
    }
    const predios = cidade.bld.map(([h, anel]) => { const q = anel.map((a) => T(...a)); return [h, q, Math.max(...q.map((p) => p[1]))] }).sort((a, b) => a[2] - b[2])
    predios.forEach(([h, q], n) => {
      const u = h * k * (urbano ? .3 : .9), topo = q.map((p) => [p[0], p[1] - u])
      if (urbano) { // casario suave: só dá a ideia das quadras, sem disputar com o percurso
        q.forEach((p, i) => { const j = (i + 1) % q.length; P(g, [p, q[j], topo[j], topo[i]], '#d9cbac') })
        P(g, topo, '#e9dec3', '#c7b592', .5 * k)
        return
      }
      P(g, q.map((p) => [p[0] + u * .55, p[1] + u * .12]), '#5b432622')
      q.forEach((p, i) => { const j = (i + 1) % q.length; P(g, [p, q[j], topo[j], topo[i]], p[0] < q[j][0] ? '#e3cba1' : '#b4946a', '#6f5437', .5 * k) })
      P(g, topo, h > 15 ? '#e8d7b4' : ['#c4694a', '#d08a5c', '#b55a41', '#d9b483', '#c97a50'][n % 5], '#6f4730', .7 * k)
    })
    // praias: o casario perto do percurso, só o telhado, para reconhecer o lugar
    for (const anel of cidade.casas || []) P(g, anel.map((q) => T(...q)), '#d98f6c', '#7d4a33', .4 * k)
    // nomes das ruas
    g.font = `italic ${Math.round(9 * k)}px Georgia,serif`; g.textAlign = 'center'
    const vistos = new Set()
    for (const [, nome, linha] of cidade.st) {
      if (!nome || vistos.has(nome)) continue
      for (let i = 1; i < linha.length; i++) {
        const a = T(...linha[i - 1]), b = T(...linha[i])
        if (Math.hypot(b[0] - a[0], b[1] - a[1]) <= g.measureText(nome).width + 8) continue
        vistos.add(nome)
        let r = Math.atan2(b[1] - a[1], b[0] - a[0]); if (Math.abs(r) > 1.57) r += Math.PI
        g.save(); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); g.rotate(r); g.lineWidth = 3 * k; g.strokeStyle = '#fdf6e3'; g.strokeText(nome, 0, 3 * k); g.fillStyle = INK; g.fillText(nome, 0, 3 * k); g.restore()
        break
      }
    }
    camada = { f, x0, y0, k }
    return camada
  }

  // mar das praias: água clara junto da areia, espuma e ondinhas
  function marinha(g, T, k) {
    const mares = [], costa = new Path2D() // um desenho por massa de água: juntas, as que se sobrepõem virariam terra
    const dentro = ([x, y], r) => r.reduce((c, [a, b], i) => { const [d, e] = r[(i + 1) % r.length]; return (b > y) !== (e > y) && x < (d - a) * (y - b) / (e - b) + a ? !c : c }, false)
    const molhado = (p) => cidade.water.some((aneis) => aneis.filter((r) => dentro(p, r)).length % 2)
    const emAlto = (a, b) => { // água dos dois lados: é emenda de duas massas de água, não é litoral
      const n = Math.hypot(b[0] - a[0], b[1] - a[1]); if (n < 40) return false
      const x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2, ox = (a[1] - b[1]) / n * 6, oy = (b[0] - a[0]) / n * 6
      return molhado([x + ox, y + oy]) && molhado([x - ox, y - oy])
    }
    for (const aneis of cidade.water) { const mar = new Path2D(); mares.push(mar); for (const anel of aneis) {
      anel.forEach((a, i) => (i ? mar.lineTo(...T(...a)) : mar.moveTo(...T(...a)))); mar.closePath()
      anel.forEach((a, i) => { // as bordas retas são o limite do mapa, não são litoral
        const b = anel[(i + 1) % anel.length], dx = Math.abs(a[0] - b[0]), dy = Math.abs(a[1] - b[1])
        if ((dx < 1 || dy < 1) && dx + dy > 25) return
        if (emAlto(a, b)) return
        costa.moveTo(...T(...a)); costa.lineTo(...T(...b))
      })
    } }
    g.lineWidth = 36 * k; g.strokeStyle = '#f7da8c'; g.stroke(costa) // areia
    g.fillStyle = MAR; for (const mar of mares) g.fill(mar, 'evenodd')
    for (const [w, cor] of [[96, '#5cb6c6'], [58, '#7fcdd0'], [28, '#a9e2da']]) for (const mar of mares) { g.save(); g.clip(mar, 'evenodd'); g.lineWidth = w * k; g.strokeStyle = cor; g.stroke(costa); g.restore() }
    const tudo = new Path2D(); for (const mar of mares) tudo.addPath(mar)
    g.save(); g.clip(tudo, 'nonzero')
    g.lineWidth = 1.6 * k; g.strokeStyle = '#ffffffaa'
    const c0 = g.canvas
    for (let i = 0; i < 1400; i++) {
      const sorte = (n) => { const q = Math.sin(n) * 43758.5453; return q - Math.floor(q) } // espalha sem formar fileiras
      const x = sorte(i * 12.9898) * c0.width, y = sorte(i * 78.233) * c0.height
      g.beginPath(); g.arc(x, y, 5 * k, 1.15 * Math.PI, 1.85 * Math.PI); g.arc(x + 9 * k, y - 4.6 * k, 5 * k, .85 * Math.PI, .15 * Math.PI, true); g.stroke()
    }
    g.restore()
    g.lineWidth = 3 * k; g.strokeStyle = '#fff'; g.stroke(costa)
  }

  // Praias: o número fica no lugar certo e o nome vai num cartão do lado do mar, um abaixo do outro (nunca se cobrem)
  let cartoes = []
  function cartoesDasPraias(ocupado) {
    const pinos = cidade.poi.map((p) => S(...p)), cel = W < 600, h = cel ? 30 : 44, r = cel ? 10 : 12
    for (let volta = 0; volta < 60; volta++) // afasta só o bastante os números vizinhos
      for (let i = 0; i < pinos.length; i++) for (let j = i + 1; j < pinos.length; j++) {
        const dx = pinos[j][0] - pinos[i][0], dy = pinos[j][1] - pinos[i][1], d = Math.hypot(dx, dy)
        if (d >= 2 * r + 2) continue
        const m = (2 * r + 2 - d) / 2, ux = d ? dx / d : 1, uy = d ? dy / d : 0
        pinos[i] = [pinos[i][0] - ux * m, pinos[i][1] - uy * m]; pinos[j] = [pinos[j][0] + ux * m, pinos[j][1] + uy * m]
      }
    const vis = pinos.map((p, i) => i).filter((i) => pinos[i][0] > 0 && pinos[i][0] < W && pinos[i][1] > 0 && pinos[i][1] < H).sort((a, b) => pinos[a][1] - pinos[b][1] || a - b)
    const passo = h + (cel ? 2 : 4), ys = vis.map((i) => pinos[i][1])
    for (let volta = 0; volta < 200; volta++) {
      for (let n = 1; n < ys.length; n++) { const falta = passo - (ys[n] - ys[n - 1]); if (falta > 0) { ys[n - 1] -= falta / 2; ys[n] += falta / 2 } }
      for (let n = 0; n < ys.length; n++) ys[n] = Math.min(H - h / 2 - (cel ? 78 : 6), Math.max(h / 2 + 6, ys[n]))
    }
    for (const [x, y] of pinos) ocupado.push([x - r, y - r, x + r, y + r])
    // o litoral na tela (pontos e percurso): o cartão fica depois dele, do lado do mar
    const costa = [...pinos]
    for (const t of cidade.rota) for (let j = 1; j < t.length; j++) {
      const a = S(...t[j - 1]), b = S(...t[j]), n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 10) || 1
      for (let q = 0; q <= n; q++) costa.push([a[0] + (b[0] - a[0]) * q / n, a[1] + (b[1] - a[1]) * q / n])
    }
    // no celular, com muitos pontos juntos, o nome aparece só no ponto em que o passeio está
    cartoes = vis.map((i, n) => [i, n]).filter(([i]) => !cel || vis.length < 9 || andando?.no === i).map(([i, n]) => {
      const t = curto(nomes[i] || '')
      c.font = `700 ${cel ? 12 : 14}px Georgia,serif`
      const w = h + c.measureText(t).width + 12, y = ys[n]
      const vizinhos = costa.filter((p) => Math.abs(p[1] - y) < h / 2 + r + 2 && p[0] - pinos[i][0] < (cel ? 90 : 260)).map((p) => p[0])
      const beira = y > H - (cel ? 190 : 130) ? 64 : 4 // não fica sob os botões
      const x = Math.max(4, Math.min(W - w - beira, Math.max(pinos[i][0], ...vizinhos) + (cel ? 18 : 40)))
      ocupado.push([x, y - h / 2, x + w, y + h / 2])
      return { i, t, x, y, w, h }
    })
    return { pinos, r }
  }
  function desenharCartoes({ pinos, r }) {
    for (const { i, x, y } of cartoes) { // linha do número até o cartão
      const [px, py] = pinos[i]
      c.lineCap = 'round'; c.beginPath(); c.moveTo(px, py); c.bezierCurveTo((px + x) / 2, py, (px + x) / 2, y, x + 4, y)
      c.lineWidth = 3.5; c.strokeStyle = '#ffffffcc'; c.stroke(); c.lineWidth = 1.3; c.strokeStyle = '#0f4d5c'; c.stroke()
    }
    for (const { i, t, x, y, w, h } of cartoes) {
      const atual = andando && andando.no === i
      c.shadowColor = '#0005'; c.shadowBlur = 6; c.shadowOffsetY = 2; c.fillStyle = atual ? '#ffe39a' : '#fff8e6'
      c.beginPath(); c.roundRect(x, y - h / 2, w, h, h / 2); c.fill(); c.shadowColor = 'transparent'; c.shadowOffsetY = 0
      c.lineWidth = 1.5; c.strokeStyle = '#2f9fb3'; c.stroke()
      const m = h / 2 - 2, cx = x + h / 2
      c.save(); c.beginPath(); c.arc(cx, y, m, 0, 7); c.fillStyle = '#cfeef2'; c.fill(); c.clip()
      const im = img[desenhos[i]]
      if (im.complete && im.naturalWidth) { const l = m * 2.2, a = l * im.naturalHeight / im.naturalWidth; c.drawImage(im, cx - l / 2, y - a / 2, l, a) }
      c.restore()
      c.beginPath(); c.arc(cx, y, m, 0, 7); c.lineWidth = 1.5; c.strokeStyle = '#2f9fb3'; c.stroke()
      c.font = `700 ${W < 600 ? 12 : 14}px Georgia,serif`; c.textAlign = 'left'; c.fillStyle = '#0f4d5c'; c.fillText(t, x + h + 3, y + (W < 600 ? 4 : 5))
    }
    pinos.forEach(([x, y], i) => {
      c.shadowColor = '#0006'; c.shadowBlur = 5; c.fillStyle = '#8a2f1d'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.shadowColor = 'transparent'
      c.lineWidth = 2; c.strokeStyle = '#fff'; c.stroke(); c.fillStyle = '#fff'; c.font = `700 ${r + 2}px Georgia,serif`; c.textAlign = 'center'; c.fillText(i + 1, x, y + r / 2 - 1)
    })
  }
  // título do mapa e rosa dos ventos, num canto livre
  function enfeites(ocupado) {
    const t = (personagem.startsWith('anchieta') ? REGIOES_ANCHIETA : REGIOES)[personagem.split('-').pop()]
    if (!t) return
    const z = W < 600 ? .75 : 1.15
    c.font = '700 17px Georgia,serif'
    const w = (c.measureText(t).width / 2 + 34) * z
    for (const [x, y] of W < 600 ? [[w + 6, 22]] : [[w + 6, 22], [W - w - 6, 22], [w + 6, H - 24], [W / 2, 22]]) {
      const caixa = [x - w, y - 16, x + w, y + 24]
      if (bate(caixa, ocupado)) continue
      ocupado.push(caixa); faixa(c, t, '', x, y, z, TEMAS['guarapari-praias'].fita); break
    }
    if (W < 600) return
    for (const [x, y] of [[60, H - 70], [60, 120], [W - 60, 90]]) {
      const caixa = [x - 40, y - 48, x + 40, y + 40]
      if (bate(caixa, ocupado)) continue
      ocupado.push(caixa); rosa(c, x, y, .65); break
    }
  }

  let onde = [] // onde cada ponto foi desenhado
  function espalhar() {
    const d = cidade.poi.map((p) => S(...p))
    if (emSelos) return selos(d)
    if (!cidade.areas && !cidade.junto) return d
    for (let volta = 0; volta < 80; volta++) {
      let mexeu = false
      for (let i = 0; i < d.length; i++) for (let j = i + 1; j < d.length; j++) {
        const dx = d[j][0] - d[i][0], dy = d[j][1] - d[i][1], mx = (largPonto(i) + largPonto(j)) * .46 + 6, my = 62
        const ox = mx - Math.abs(dx), oy = my - Math.abs(dy)
        if (ox <= 0 || oy <= 0) continue
        mexeu = true
        const e = ox / mx < oy / my ? 0 : 1, m = ((e ? oy : ox) / 2 + .5) * ((e ? dy : dx) < 0 ? -1 : 1)
        d[i][e] -= m; d[j][e] += m
      }
      if (!mexeu) break
    }
    return d
  }
  // selos: partem de um pouco acima do lugar e se afastam até não se tocarem, sem sair da tela nem ficar sob os botões
  function selos(real) {
    const R = raio(), folga = W < 600 ? 10 : 30, d = real.map(([x, y], i) => [x + i * 3, y - R - 12]) // no mesmo lugar, abrem na ordem dos números
    const visto = real.map(([x, y]) => x > 0 && x < W && y > 0 && y < H)
    for (let volta = 0; volta < 120; volta++) {
      for (let i = 0; i < d.length; i++) for (let j = i + 1; j < d.length; j++) {
        const dx = d[j][0] - d[i][0], dy = d[j][1] - d[i][1], dist = Math.hypot(dx, dy) || .1, falta = 2 * R + folga - dist
        if (falta <= 0) continue
        const m = falta / 2 + .3, ux = dist > .1 ? dx / dist : 1, uy = dist > .1 ? dy / dist : 0
        d[i][0] -= ux * m; d[i][1] -= uy * m; d[j][0] += ux * m; d[j][1] += uy * m
      }
      d.forEach((p, i) => {
        if (!visto[i]) return
        p[0] = Math.max(R + 14, Math.min(W - R - 8, p[0])); p[1] = Math.max(R + 14, Math.min(H - R - (W < 600 ? 66 : 24), p[1]))
        if (p[0] > W - R - 70 && p[1] > H - R - 185) p[0] = W - R - 70
      })
    }
    return d
  }
  function selo(i, [x, y]) {
    const R = raio(), atual = andando && andando.no === i, im = img[desenhos[i]]
    c.shadowColor = '#0006'; c.shadowBlur = 8; c.shadowOffsetY = 3; c.fillStyle = atual ? '#ffe9a8' : '#fffdf6'
    c.beginPath(); c.arc(x, y, R, 0, 7); c.fill(); c.shadowColor = 'transparent'; c.shadowOffsetY = 0
    if (im.complete && im.naturalWidth) {
      const prop = im.naturalHeight / im.naturalWidth, l = Math.min(R * 1.6, R * 1.6 / prop)
      c.drawImage(im, x - l / 2, y - l * prop / 2, l, l * prop)
    }
    c.beginPath(); c.arc(x, y, R, 0, 7); c.lineWidth = 3; c.strokeStyle = '#8a2f1d'; c.stroke()
    const n = W < 600 ? 11 : 14, nx = x - R * .75, ny = y - R * .75
    c.fillStyle = '#8a2f1d'; c.beginPath(); c.arc(nx, ny, n, 0, 7); c.fill(); c.lineWidth = 2; c.strokeStyle = '#fff'; c.stroke()
    c.fillStyle = '#fff'; c.font = `700 ${n + 2}px Georgia,serif`; c.textAlign = 'center'; c.fillText(i + 1, nx, ny + n / 2 - 1)
  }
  const bate = (a, lista) => lista.some((r) => a[0] < r[2] && a[2] > r[0] && a[1] < r[3] && a[3] > r[1])

  function ruas() {
    prender()
    const { f, x0, y0, k } = preparar()
    c.fillStyle = praia ? '#d5e3a3' : cidade.areas ? '#cfdcA6' : '#e6d4a6'; c.fillRect(0, 0, W, H)
    c.drawImage(f, ...S(x0, y0), f.width / k * v.z, f.height / k * v.z)
    if (praia && !cidade.cheio) { // o mar continua além do fim dos dados, em cima e embaixo
      const pts = cidade.water.flat(2), ys = pts.map((p) => p[1])
      for (const [fim, dy] of [[Math.max(...ys), 1], [Math.min(...ys), -1]]) {
        const borda = pts.filter((p) => Math.abs(p[1] - fim) < 2).map((p) => p[0])
        if (!borda.length || Math.max(...borda) - Math.min(...borda) < 40) continue
        const [sx, sy] = S(Math.min(...borda), fim - 4 * dy)
        c.fillStyle = MAR
        if (dy > 0) c.fillRect(sx, sy, W - sx, Math.max(0, H - sy)); else c.fillRect(sx, 0, W - sx, Math.max(0, sy))
      }
    }
    if (cidade.areas && !cidade.serra && !cidade.cheio) { // a leste o mapa termina no mar: continua o mar até a borda da tela
      const leste = S(Math.max(...cidade.water.flat(2).map((p) => p[0])), 0)[0] - 26
      if (leste < W) { c.fillStyle = MAR; c.fillRect(leste, 0, W - leste, H) }
      if (cidade.sul) { // e ao sul, onde o barco vai até o navio afundado
        const [x0, , y] = cidade.sul, [sx, sy] = S(x0 + 30, y - 30)
        if (sy < H) { c.fillStyle = '#84b6b6'; c.fillRect(sx, sy, W - sx, H - sy) }
      }
    }
    trilha(c, () => { for (const t of cidade.rota) { caminho(c, t.map((a) => S(...a))); c.stroke() } }, 5, [3, 11]) // o percurso
    const ocupado = [] // o que já está desenhado, para nenhum nome escrever por cima
    let marcas = null
    if (praia) { marcas = cartoesDasPraias(ocupado); onde = marcas.pinos } else onde = espalhar()
    const altura = (i) => largPonto(i) * (img[desenhos[i]].naturalHeight || 1) / (img[desenhos[i]].naturalWidth || 1)
    if (emSelos) { const R = raio(); for (const [x, y] of onde) ocupado.push([x - R - 6, y - R - 8, x + R, y + R]) }
    else if (!praia) onde.forEach(([x, y], i) => { const l = largPonto(i), alt = altura(i); ocupado.push([x - l / 2, y + 6 - alt, x + l / 2, y + 6], [x - 13, y - alt - 21, x + 13, y - alt + 5]) })
    const placas = distanciasNoMapa(ocupado)
    if (praia) enfeites(ocupado)
    c.font = 'italic 700 13px Georgia,serif'; c.textAlign = 'center'
    for (const [nome, aneis] of cidade.areas || []) {
      // o nome fica no maior pedaço da área (não nas ilhotas) e só se couber inteiro; o ponto já nomeado não repete
      if (nomes.some((n) => n.includes(nome.split(' ').pop()))) continue
      if (!aneis.some((r) => r.length)) continue
      const maior = aneis.filter((r) => r.length).reduce((m, r) => (area(r) > area(m) ? r : m))
      const [x, y] = S(maior.reduce((t, p) => t + p[0], 0) / maior.length, maior.reduce((t, p) => t + p[1], 0) / maior.length)
      const meia = c.measureText(nome).width / 2
      const alto = [24, -20, 60].find((d) => x > meia + 6 && x < W - meia - 6 && y + d > 20 && y + d < H - 8 && !bate([x - meia, y + d - 12, x + meia, y + d + 4], ocupado))
      if (alto === undefined) continue
      ocupado.push([x - meia, y + alto - 12, x + meia, y + alto + 4])
      c.lineWidth = 3.5; c.strokeStyle = '#f6e7c1'; c.strokeText(nome, x, y + alto); c.fillStyle = '#2f4f24'; c.fillText(nome, x, y + alto)
    }
    const ordem = praia ? [] : cidade.poi.map((p, i) => i).sort((a, b) => onde[a][1] - onde[b][1])
    for (const i of ordem) { // traço do desenho afastado até o lugar certo
      const q = onde[i], real = S(...cidade.poi[i])
      if (Math.hypot(q[0] - real[0], q[1] - real[1]) < 8) continue
      c.lineWidth = 3.5; c.strokeStyle = '#fff6dc'; c.beginPath(); c.moveTo(...real); c.lineTo(q[0], q[1]); c.stroke()
      c.lineWidth = 1.5; c.strokeStyle = INK; c.stroke()
      c.fillStyle = INK; c.beginPath(); c.arc(real[0], real[1], 3, 0, 7); c.fill()
    }
    for (const i of ordem) {
      const q = onde[i], larg = largPonto(i)
      if (emSelos) { selo(i, q); continue }
      figura(desenhos[i], q[0], q[1] + 6, larg)
      const y = q[1] - altura(i) - 8
      c.shadowColor = '#0006'; c.shadowBlur = 5; c.fillStyle = '#8a2f1d'; c.beginPath(); c.arc(q[0], y, 13, 0, 7); c.fill(); c.shadowColor = 'transparent'
      c.strokeStyle = '#f6e7c1'; c.lineWidth = 2; c.stroke(); c.fillStyle = '#fff'; c.font = '700 14px Georgia,serif'; c.textAlign = 'center'; c.fillText(i + 1, q[0], y + 5)
    }
    if (praia) desenharCartoes(marcas)
    if (emSelos) for (const i of ordem) { // nome curto embaixo, em cima ou ao lado do selo, só onde couber
      if (!nomes[i]) continue
      const [x, y] = onde[i], R = raio(), t = nomes[i].replace(/ \(.*\)/, '').replace(/ (Angelina|e Igreja|e colônia|Nacional|de Anchieta|de Guarapari).*/, '').replace(/^(Antiga|Comunidade de) /, '').replace(/,.*/, '')
      c.font = `700 ${W < 600 ? 11 : 14}px Georgia,serif`; const w = c.measureText(t).width + 12
      const caixa = [[x - w / 2, y + R + 4], [x - w / 2, y - R - 22], [x + R + 6, y - 9], [x - R - 6 - w, y - 9]]
        .map(([cx, cy]) => [cx, cy, cx + w, cy + 18]).find((r) => r[0] > 4 && r[2] < W - 4 && r[1] > 2 && r[3] < H - 2 && !bate(r, ocupado))
      if (!caixa) continue
      ocupado.push(caixa); c.fillStyle = '#fffdf6ee'; c.beginPath(); c.roundRect(caixa[0], caixa[1], w, 18, 9); c.fill()
      c.lineWidth = 1; c.strokeStyle = '#8a2f1d'; c.stroke(); c.fillStyle = INK; c.textAlign = 'center'; c.fillText(t, caixa[0] + w / 2, caixa[1] + (W < 600 ? 13 : 14))
    }
    if (cidade.areas && !emSelos) for (const i of ordem) { // nomes: à direita, à esquerda, embaixo ou em cima
      if (!nomes[i]) continue
      const [x, base] = onde[i], y = base - altura(i) - 8
      const t = nomes[i].replace(/ \(.*\)/, '').replace(/,.*/, '').replace(/^(Praia|Prainha) (d[aeo]s? )?/, '')
      c.font = 'italic 700 13px Georgia,serif'; const w = c.measureText(t).width
      const caixa = [[x + 17, y], [x - 17 - w, y], [x - w / 2, base + 18], [x - w / 2, y - 23]]
        .map(([cx, cy]) => [cx, cy - 9, cx + w, cy + 7]).find((r) => r[0] > 4 && r[2] < W - 4 && r[1] > 2 && r[3] < H - 2 && !bate(r, ocupado))
      if (!caixa) continue
      ocupado.push(caixa); c.textAlign = 'left'; c.lineWidth = 3.5; c.strokeStyle = '#fff6dc'; c.strokeText(t, caixa[0], caixa[1] + 13); c.fillStyle = INK; c.fillText(t, caixa[0], caixa[1] + 13)
    }
    for (const [x, y, t, w] of placas) { // as distâncias ficam por cima, bem visíveis
      c.shadowColor = '#0007'; c.shadowBlur = 6; c.fillStyle = '#fff'; c.beginPath(); c.roundRect(x - w / 2, y - 13, w, 26, 13); c.fill(); c.shadowColor = 'transparent'
      c.lineWidth = 2.5; c.strokeStyle = '#b3261e'; c.stroke(); c.fillStyle = '#7a1a14'; c.font = '700 15px Georgia,serif'; c.textAlign = 'center'; c.fillText(t, x, y + 5)
    }
    if (andando) { // parado num ponto, o personagem fica junto do desenho dele
      const p = cidade.poi[andando.no], parado = andando.p[0] === p[0] && andando.p[1] === p[1]
      const aqui = parado ? (emSelos ? [onde[andando.no][0] - raio() - 12, onde[andando.no][1] + raio()] : onde[andando.no]) : S(...andando.p), navegando = parado ? barco(andando.no) : andando.mar
      viajante(navegando ? [aqui[0], aqui[1] - 8] : aqui, navegando ? 0 : andando.t, andando.lado)
      if (navegando) barquinho(aqui, andando.lado, andando.t)
      if (andando.falta && andando.s < 1) balao(S(...andando.p), `Faltam ${longe(andando.falta * (1 - andando.s))} · ${andando.mar ? 'de barco' : tempo(andando.falta, andando.meio)}`, andando.mar ? 112 : 78)
    }
    ocupado.push([W - 68, H - 122, W, H], [W - 175, H - 180, W, H - 122]) // botões do mapa
    if (andando) { const [x, y] = S(...andando.p); ocupado.push([x - 30, y - 70, x + 30, y + 8]); if (andando.s < 1) ocupado.push([x - 160, y - 125, x + 160, y - 70]) }
    escala(ocupado)
  }
  // o lugar de cada placa de distância, sobre o percurso e sem cobrir nada
  function distanciasNoMapa(ocupado) {
    const metros = distancias(cidade), placas = []
    c.lineCap = 'round'
    // cada placa fica sobre o percurso; o trecho das ilhas vai por terra até Perocão e de lá pelo mar
    const trechos = [], tela = (l) => l.map((p) => S(...p))
    for (let i = 1; i < onde.length; i++) {
      const via = cidade.rota[i - 1]
      if (!barco(i)) { trechos.push([tela(via), longe(metros[i])]); continue }
      if (i > cidade.embarque) { trechos.push([tela(via), `⛵ ${longe(metros[i])} de barco`]); continue }
      const terra = via.slice(0, -cidade.mar), mar = via.slice(-(cidade.mar + 1))
      trechos.push([tela(terra), `${longe(comprimento(terra) * 8)} de carro`], [tela(mar), `⛵ ${longe(comprimento(mar) * 8)} de barco`])
    }
    if (cidade.porto) {
      const [x, y] = S(...cidade.porto)
      c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, 8, 0, 7); c.fill(); c.lineWidth = 3; c.strokeStyle = '#b3261e'; c.stroke()
      trechos.unshift([[[x, y], [x, y + 1]], `⚓ Embarque: ${cidade.cais || 'Perocão'}`])
    }
    for (const [linha, t] of trechos) {
      // a placa fica no meio do caminho (pelo comprimento)
      let resto = comprimento(linha) / 2, k = 1
      while (k < linha.length - 1 && resto > comprimento(linha.slice(k - 1, k + 1))) resto -= comprimento(linha.slice(k - 1, k + 1)), k++
      const a = linha[k - 1], b = linha[k]
      c.font = '700 15px Georgia,serif'
      const w = c.measureText(t).width + 18, n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (a[1] - b[1]) / n, ny = (b[0] - a[0]) / n
      let lugar
      for (const fora of [0, 24, -24, 46, -46]) {
        for (const f of [.5, .3, .7]) {
          const x = a[0] + (b[0] - a[0]) * f + nx * fora, y = a[1] + (b[1] - a[1]) * f + ny * fora, r = [x - w / 2, y - 14, x + w / 2, y + 14]
          if (x > w / 2 && x < W - w / 2 && y > 14 && y < H - 14 && !bate(r, ocupado)) { lugar = [x, y, fora, f]; ocupado.push(r); break }
        }
        if (lugar) break
      }
      if (!lugar) continue
      const [x, y, fora, f] = lugar
      if (fora) { c.lineWidth = 1.5; c.strokeStyle = INK; caminho(c, [[x, y], [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]]); c.stroke() }
      placas.push([x, y, t, w])
    }
    return placas
  }
  const barco = (i) => Boolean(cidade.porto) && i >= cidade.embarque // das Três Ilhas em diante
  // pontos do caminho que ficam no mar (o fim do último trecho)
  const noMar = () => new Set(cidade.porto ? [...cidade.rota[cidade.embarque - 1].slice(-(cidade.mar + 1)), ...cidade.rota.slice(cidade.embarque).flat()].map(String) : [])
  // escuna de dois mastros, vista de lado, com a proa para onde vai
  function barquinho([x, y], lado, t) {
    const forma = (pts, cor) => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.closePath(); c.fillStyle = cor; c.fill(); c.stroke() }
    c.save(); c.translate(x, y + Math.sin(t * 4) * 2); c.scale(1.8 * lado, 1.8); c.lineJoin = c.lineCap = 'round'
    c.strokeStyle = '#4a3320'
    c.lineWidth = 1.6
    for (const [mx, alto] of [[-13, 46], [13, 52]]) { c.beginPath(); c.moveTo(mx, -6); c.lineTo(mx, -alto); c.stroke() }
    c.beginPath(); c.moveTo(26, -10); c.lineTo(40, -17); c.stroke() // gurupés
    c.lineWidth = .9
    for (const [mx, alto] of [[-13, 46], [13, 52]]) { // velas cheias de vento, atrás de cada mastro
      c.beginPath(); c.moveTo(mx - 1, -alto + 5); c.quadraticCurveTo(mx - 14, -alto + 20, mx - 17, -14); c.quadraticCurveTo(mx - 9, -11, mx - 1, -13); c.closePath(); c.fillStyle = '#fdf6e3'; c.fill(); c.stroke()
      forma([[mx, -alto], [mx + 9, -alto + 3], [mx, -alto + 6]], '#b3261e') // bandeirola
    }
    forma([[15, -46], [39, -17], [15, -14]], '#f6e7c1') // vela de proa
    c.beginPath(); c.moveTo(-31, -15); c.lineTo(-22, -11); c.lineTo(20, -10); c.lineTo(33, -13); c.quadraticCurveTo(28, 1, 16, 4); c.lineTo(-18, 4); c.quadraticCurveTo(-28, 0, -31, -15); c.closePath()
    c.fillStyle = '#8a4b23'; c.fill(); c.lineWidth = 1.2; c.stroke()
    c.strokeStyle = '#f4d285'; c.lineWidth = 2; c.beginPath(); c.moveTo(-27, -7); c.quadraticCurveTo(0, -3, 29, -7); c.stroke()
    c.fillStyle = '#4a3320'; for (const px of [-16, -6, 4, 14]) { c.beginPath(); c.arc(px, -1, 1.4, 0, 7); c.fill() }
    c.strokeStyle = '#fff'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-38, 5); c.quadraticCurveTo(-20, 0, -4, 5); c.quadraticCurveTo(14, 10, 38, 3); c.stroke()
    c.restore()
  }
  function balao([x, y], t, alto = 78) {
    c.font = '700 15px Georgia,serif'; c.textAlign = 'center'
    const w = c.measureText(t).width + 24, cx = Math.min(W - w / 2 - 6, Math.max(w / 2 + 6, x)), base = Math.max(48, y - alto)
    c.shadowColor = '#0007'; c.shadowBlur = 8; c.fillStyle = '#fff'; c.beginPath(); c.roundRect(cx - w / 2, base - 32, w, 32, 12); c.fill(); c.shadowColor = 'transparent'
    c.beginPath(); c.moveTo(x - 8, base - 1); c.lineTo(x, base + 11); c.lineTo(x + 8, base - 1); c.fill()
    c.fillStyle = '#7a1a14'; c.fillText(t, cx, base - 11)
  }
  // o que falta até o próximo ponto, escrito junto da escala
  function proximo() {
    const metros = distancias(cidade), indo = andando && andando.s < 1 && andando.falta
    const i = indo ? andando.no : andando ? andando.no + 1 : 1
    if (i >= cidade.poi.length) return 'Você está no último ponto'
    const m = indo ? andando.falta : metros[i]
    return `${andando ? 'Até o' : 'Do ponto 1 ao'} ponto ${i + 1}: ${longe(indo ? m * (1 - andando.s) : m)} · ${tempo(m, indo ? andando.meio : meio(cidade, i - 1, i))}`
  }
  // escala no canto do mapa, para mostrar o tamanho real dos caminhos
  function escala(ocupado) {
    const porPx = (cidade.areas ? 8 : 1) / v.z // metros por pixel
    const m = [5000, 2000, 1000, 500, 200, 100, 50, 20].find((n) => n / porPx <= (W < 600 ? 140 : 220)) || 20, w = m / porPx
    const ate = proximo(), f = W < 600 ? 11 : 16
    // no celular a caixa é baixa e fica no canto de baixo, para não cobrir os pontos
    const linhas = [ate, `Escala: ${m < 1000 ? `${m} m` : `${m / 1000} km`}`]
    c.font = `700 ${f}px Georgia,serif`; c.textAlign = 'left'
    const bw = Math.min(W - 12, Math.max(w, ...linhas.map((l) => c.measureText(l).width)) + 20), bh = linhas.length * (f + 5) + (W < 600 ? 16 : 22)
    const [bx, by] = lugarDaCaixa(bw, bh, ocupado), x = bx + 10
    c.shadowColor = '#0007'; c.shadowBlur = 6; c.fillStyle = '#fff'; c.beginPath(); c.roundRect(bx, by, bw, bh, 10); c.fill(); c.shadowColor = 'transparent'
    linhas.forEach((l, i) => { c.fillStyle = i === linhas.length - 1 ? INK : '#7a1a14'; c.fillText(l, x, by + (i + 1) * (f + 5), bw - 20) })
    const y = by + bh - 6
    c.lineCap = 'butt'
    for (let i = 0; i < 4; i++) { c.fillStyle = i % 2 ? '#f4d285' : INK; c.fillRect(x + w / 4 * i, y - 8, w / 4, 8) }
    c.lineWidth = 1.5; c.strokeStyle = INK; c.strokeRect(x, y - 8, w, 8)
  }
  // o mar fica a leste: a caixa procura primeiro o lado direito e nunca fica sobre um ponto quando há espaço livre
  function lugarDaCaixa(w, h, ocupado) {
    const dir = W - w - 8, meio = (H - h) / 2
    const lugares = [...(W < 600 ? [[8, H - h - 8]] : []), [dir - 62, H - h - 8], [dir, H - h - 190], [dir, 8], [dir, meio], [(W - w) / 2, 8], [(W - w) / 2, H - h - 8], [8, 8], [8, H - h - 8]]
      .filter(([x, y]) => x >= 4 && y >= 4)
    const coberto = ([x, y]) => ocupado.reduce((t, r) => t + Math.max(0, Math.min(x + w, r[2]) - Math.max(x, r[0])) * Math.max(0, Math.min(y + h, r[3]) - Math.max(y, r[1])), 0)
    return lugares.reduce((melhor, l) => (coberto(l) < coberto(melhor) ? l : melhor), lugares[0] || [4, 4])
  }
  function viajante([x, y], t, lado = 1) {
    const passo = Math.sin(t * 11), sobe = Math.abs(Math.cos(t * 11)) * 2.5
    c.save(); c.translate(x, y); c.scale(1.8 * lado, 1.8); c.lineCap = 'round'; c.lineJoin = 'round'
    c.fillStyle = '#0004'; c.beginPath(); c.ellipse(0, 0, 10, 3.5, 0, 0, 7); c.fill()
    ;(VIAJANTES[base(personagem)] || VIAJANTES.guarapari)(c, passo, sobe)
    c.restore()
  }

  const desenhar = () => { if (vivo) (modo === 'es' ? estado : ruas)() }
  let pedido = 0
  function pedir() { if (!pedido) pedido = requestAnimationFrame(() => { pedido = 0; desenhar() }) }

  // interrompe uma caminhada sem perder o lugar da trilha: quem estava andando volta ao ponto de onde saiu
  function parar() {
    cancelAnimationFrame(quadro)
    if (andando && andando.s < 1) andando = andando.de === null ? null : { no: andando.de, p: cidade.poi[andando.de], t: 0, s: 1, lado: andando.lado }
  }
  // mostra um local sem mexer na trilha: o personagem fica onde está
  function mostrar(i) {
    if (modo !== 'cidade') ver('cidade'); else parar()
    v.z = Math.max(v.z, (W < 600 ? .9 : 1.25) * (cidade.areas ? 1.6 : 1)); v.x = cidade.poi[i][0]; v.y = cidade.poi[i][1] - 40
    prender(); desenhar()
  }
  function ver(m) {
    parar(); modo = m
    if (m === 'es') {
      const xs = es.city.map((p) => p[0]), ys = es.city.map((p) => p[1])
      v = { x: (Math.min(...xs) + Math.max(...xs)) / 2 + 30, y: (Math.min(...ys) + Math.max(...ys)) / 2 - 20,
        z: Math.min(W / (Math.max(...xs) - Math.min(...xs) + 330), H / (Math.max(...ys) - Math.min(...ys) + 190)) }
    } else {
      const ys = cidade.poi.map((p) => p[1]), xs = cidade.poi.map((p) => p[0])
      v = { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 - 60, z: Math.min(W / 800, H / 900) * 1.05 }
      // trilhas da natureza e das praias: enquadra todos os pontos, ocupando a tela
      if (praia) { // as praias ficam à esquerda e o mar, à direita, sobra para os cartões com os nomes
        const larg = Math.max(...xs) - Math.min(...xs), alt = (Math.max(...ys) - Math.min(...ys)) * .82
        const util = W - (W < 600 ? 170 : 300)
        const z = Math.max(minimo(), Math.min(3, util / (larg || 1), (H - (W < 600 ? 160 : 120)) / (alt || 1)))
        const sobra = Math.max(0, util - larg * z) / 2
        v = { x: Math.min(...xs) + (W / 2 - 34 - sobra) / z, y: (Math.min(...ys) + Math.max(...ys)) / 2 + (W < 600 ? 28 : 8) / z, z }
      } else if (cidade.areas) v = { x: v.x + 20, y: v.y + 60, z: Math.max(minimo(), Math.min(3, W / (Math.max(...xs) - Math.min(...xs) + 380), H / ((Math.max(...ys) - Math.min(...ys)) * .82 + 300))) }
      if (W < 600) { // celular: sobram as margens da escala (embaixo), dos botões (direita) e dos desenhos (em cima)
        const [esq, dir, cima, baixo] = praia ? [28, 160, 56, 86] : [cidade.cheio && cidade.serra ? 66 : 44, 74, cidade.serra ? 100 : 90, 86], a = achatar()
        const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys)
        const z = Math.max(minimo(), Math.min(3, (W - esq - dir) / (x1 - x0 || 1), (H - cima - baixo) / ((y1 - y0) * a || 1)))
        v = { x: (x0 + x1) / 2 + (dir - esq) / 2 / z, y: (y0 + y1) / 2 - (cima - baixo) / 2 / (z * a), z }
      }
    }
    desenhar()
  }
  function ajustar() {
    const r = cv.getBoundingClientRect()
    if (!r.width || !r.height) return
    dpr = Math.min(devicePixelRatio || 1, 2); W = r.width; H = r.height
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); c.setTransform(dpr, 0, 0, dpr, 0, 0); desenhar()
  }
  // Anda pelas ruas do ponto em que está até o ponto i e avisa quando chega. A velocidade é a mesma em qualquer aparelho.
  function irPara(i) {
    if (modo !== 'cidade') ver('cidade')
    parar()
    const antes = andando ? andando.no : null, de = antes ?? 0
    let t = [cidade.poi[i]]
    if (i !== de) t = (i > de ? cidade.rota.slice(de, i) : cidade.rota.slice(i, de).reverse().map((x) => [...x].reverse())).flat()
    const dist = t.map((p, n) => (n ? Math.hypot(p[0] - t[n - 1][0], p[1] - t[n - 1][1]) : 0)).map((((s) => (d) => (s += d))(0)))
    const total = dist[dist.length - 1], dura = Math.min(7, Math.max(.01, total / 110)) // segundos
    const falta = distancias(cidade).slice(Math.min(de, i) + 1, Math.max(de, i) + 1).reduce((a, b) => a + b, 0)
    andando = { no: i, de: antes, p: t[0], t: 0, s: 0, falta, meio: meio(cidade, de, i), lado: andando?.lado || 1 }
    v.z = Math.max(v.z, (W < 600 ? .9 : 1.25) * (cidade.areas ? 1.6 : 1)); v.x = t[0][0]; v.y = t[0][1] - 40
    let ini = 0
    const mar = noMar()
    const passo = (agora) => {
      if (!ini) ini = agora
      const s = Math.max(0, Math.min(1, (agora - ini) / 1000 / dura)), d = s * total
      let n = 1; while (n < t.length - 1 && dist[n] < d) n++
      const a = t[n - 1], b = t[n] || a, f = b === a ? 0 : (d - dist[n - 1]) / (dist[n] - dist[n - 1] || 1)
      if (Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]) * .15) andando.lado = b[0] < a[0] ? -1 : 1 // vira para onde vai
      andando.p = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; andando.t = (agora - ini) / 1000; andando.s = s; andando.mar = mar.has(String(a)) && mar.has(String(b))
      v.x += (andando.p[0] - v.x) * .08; v.y += (andando.p[1] - 40 - v.y) * .08
      desenhar()
      if (s < 1) quadro = requestAnimationFrame(passo); else aoPonto(i)
    }
    quadro = requestAnimationFrame(passo)
  }
  const zoom = (f, x = W / 2, y = H / 2) => {
    const antes = v.z; v.z *= f; prender()
    v.x += (x - W / 2) * (1 / antes - 1 / v.z); v.y += (y - H / 2) * (1 / antes - 1 / v.z) / achatar(); pedir()
  }

  const cidadeEm = (x, y) => areas.find(([, [x0, y0, x1, y1]]) => x >= x0 - 4 && x <= x1 + 4 && y >= y0 - 4 && y <= y1 + 4)?.[0]
  const local = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] }
  cv.onpointerdown = (e) => { dedos.set(e.pointerId, local(e)); arrasto = { andou: dedos.size > 1 ? 99 : 0 }; cv.setPointerCapture(e.pointerId) }
  cv.onpointermove = (e) => {
    const antes = dedos.get(e.pointerId)
    if (!antes) { cv.style.cursor = modo === 'es' && COM_PASSEIO.includes(cidadeEm(...local(e))) ? 'pointer' : ''; return } // mãozinha só onde há passeio
    const p = local(e)
    if (dedos.size === 2) { // pinça para aproximar
      const o = [...dedos].find(([id]) => id !== e.pointerId)[1]
      zoom(Math.hypot(p[0] - o[0], p[1] - o[1]) / (Math.hypot(antes[0] - o[0], antes[1] - o[1]) || 1), (p[0] + o[0]) / 2, (p[1] + o[1]) / 2)
    } else {
      arrasto.andou += Math.abs(p[0] - antes[0]) + Math.abs(p[1] - antes[1])
      v.x -= (p[0] - antes[0]) / v.z; v.y -= (p[1] - antes[1]) / v.z / achatar(); pedir()
    }
    dedos.set(e.pointerId, p)
  }
  cv.onpointerup = (e) => {
    dedos.delete(e.pointerId)
    if (!arrasto || arrasto.andou >= 8) return
    const [x, y] = local(e); arrasto = null
    if (modo === 'es') {
      const nome = cidadeEm(x, y)
      if (COM_PASSEIO.includes(nome)) return aoEntrar(nome)
      if (nome) return // cidade ainda sem passeio: o toque não faz nada
      const perto = es.mun.filter((m) => !CIDADES.some((c) => c[0] === m.n)).map((m) => { const s = S(...m.c); return [Math.hypot(x - s[0], y - s[1]), m] }).sort((a, b) => a[0] - b[0])[0]
      aoMunicipio(perto[0] < 30 ? perto[1] : null)
    } else {
      const cartao = praia && cartoes.find((k) => x >= k.x && x <= k.x + k.w && Math.abs(y - k.y) <= k.h / 2)
      const i = cartao ? cartao.i : praia || emSelos ? onde.findIndex((s) => Math.hypot(x - s[0], y - s[1]) < (emSelos ? raio() + 4 : 16)) : onde.findIndex((s, n) => { const l = largPonto(n); return Math.abs(x - s[0]) < l / 2 && y < s[1] + 10 && y > s[1] - l })
      if (i >= 0) aoVer(i) // tocar num local só abre a ficha dele
    }
  }
  cv.onpointercancel = (e) => { dedos.delete(e.pointerId) }
  cv.onwheel = (e) => zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15, ...local(e))
  fundo.onload = pedir
  const olho = new ResizeObserver(ajustar); olho.observe(cv)
  ajustar(); ver('es')
  return { ver, irPara, mostrar, zoom, fim: () => { vivo = false; parar(); olho.disconnect() } }
}
