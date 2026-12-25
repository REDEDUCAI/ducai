// Cidade 3D da Cidade Cidadã, toda desenhada por código (sem arquivos de modelos ou texturas de terceiros).
// Carregada só quando o jogo abre. Ruas: faixa central em x (|x| < 5) e em z (|z| < 5) a partir da praça central.
import * as THREE from 'three'
import { LIXO } from '../../lib/cidade'

const LIMITE = 42
export function criarMundo(el, { qualidade = 'auto', missoes, placas, travessia, aoAproximar, aoAlertar, aoQuadro }) {
  const fraco = qualidade === 'baixa' || (qualidade === 'auto' && ((navigator.hardwareConcurrency || 4) <= 4 || (navigator.deviceMemory || 4) <= 4))
  const renderer = new THREE.WebGLRenderer({ antialias: !fraco, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, fraco ? 1 : 1.75))
  renderer.shadowMap.enabled = !fraco
  el.appendChild(renderer.domElement)
  const cena = new THREE.Scene()
  cena.background = new THREE.Color('#9fd3f5')
  cena.fog = new THREE.Fog('#bfe0f7', fraco ? 35 : 60, fraco ? 80 : 150)
  const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 220)
  camera.rotation.order = 'YXZ'
  cena.add(new THREE.HemisphereLight('#eaf6ff', '#6b7a55', 1.5))
  const sol = new THREE.DirectionalLight('#fff2d6', 2)
  sol.position.set(30, 50, 20); sol.castShadow = !fraco
  Object.assign(sol.shadow.camera, { left: -55, right: 55, top: 55, bottom: -55, far: 130 })
  sol.shadow.mapSize.set(1024, 1024)
  cena.add(sol)

  const mats = new Map(), geos = new Map()
  const mat = (cor) => mats.get(cor) || mats.set(cor, new THREE.MeshStandardMaterial({ color: cor, roughness: 0.85 })).get(cor)
  const geo = (chave, fn) => geos.get(chave) || geos.set(chave, fn()).get(chave)
  const solidos = [] // [x1, z1, x2, z2]
  const por = (m, x, y, z, pai = cena) => { m.position.set(x, y, z); m.castShadow = !fraco; m.receiveShadow = !fraco; pai.add(m); return m }
  const caixa = (l, a, p, cor, x, y, z, pai, material) => por(new THREE.Mesh(geo(`c${l},${a},${p}`, () => new THREE.BoxGeometry(l, a, p)), material || mat(cor)), x, y, z, pai)
  const cil = (r, a, cor, x, y, z, pai, r2 = r) => por(new THREE.Mesh(geo(`y${r},${r2},${a}`, () => new THREE.CylinderGeometry(r, r2, a, 10)), mat(cor)), x, y, z, pai)
  const esfera = (r, cor, x, y, z, pai) => por(new THREE.Mesh(geo(`e${r}`, () => new THREE.IcosahedronGeometry(r, 1)), mat(cor)), x, y, z, pai)
  const bloquear = (x, z, l, p) => solidos.push([x - l / 2, z - p / 2, x + l / 2, z + p / 2])

  function texto(t, l, a, fundo = '#12306b', cor = '#fff') {
    const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * a / l)
    const g = c.getContext('2d'); g.fillStyle = fundo; g.fillRect(0, 0, c.width, c.height)
    g.fillStyle = cor; g.textAlign = 'center'; g.textBaseline = 'middle'
    let px = c.height * 0.6; do { g.font = `bold ${px}px system-ui, sans-serif`; px -= 2 } while (g.measureText(t).width > c.width * 0.9)
    g.fillText(t, c.width / 2, c.height / 2)
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace
    return new THREE.Mesh(new THREE.PlaneGeometry(l, a), new THREE.MeshBasicMaterial({ map: tex }))
  }
  const fachadas = new Map()
  function fachada(cor) {
    if (fachadas.has(cor)) return fachadas.get(cor)
    const c = document.createElement('canvas'); c.width = c.height = 128
    const g = c.getContext('2d'); g.fillStyle = cor; g.fillRect(0, 0, 128, 128)
    for (const x of [14, 74]) { g.fillStyle = '#f4f1ea'; g.fillRect(x - 3, 27, 46, 70); g.fillStyle = '#3d6d8f'; g.fillRect(x, 30, 40, 64); g.fillStyle = '#9cc6e0'; g.fillRect(x, 30, 40, 22); g.fillStyle = '#f4f1ea'; g.fillRect(x + 18, 30, 4, 64) }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; fachadas.set(cor, tex); return tex
  }
  function predio(x, z, l, a, p, cor, nome) {
    const lados = [p, p, 0, 0, l, l].map((w) => { if (!w) return mat('#8d8f96'); const t = fachada(cor).clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(Math.round(w / 3), Math.round(a / 3)); return new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 }) })
    caixa(l, a, p, cor, x, a / 2, z, cena, lados)
    caixa(l + 0.4, 0.4, p + 0.4, '#5d6470', x, a + 0.2, z)
    bloquear(x, z, l, p)
    if (nome) { // placa na frente virada para o centro
      const s = texto(nome, Math.min(l - 1, 9), 1.2), frente = z < 0 ? 1 : -1
      s.position.set(x, 3.4, z + frente * (p / 2 + 0.06)); if (frente < 0) s.rotation.y = Math.PI; cena.add(s)
      caixa(1.8, 2.6, 0.2, '#5a3b24', x, 1.3, z + frente * (p / 2 + 0.05))
    }
  }

  // Chão, ruas, calçadas e faixas
  const plano = (l, p, cor, x, z, y = 0) => { const m = new THREE.Mesh(geo(`p${l},${p}`, () => new THREE.PlaneGeometry(l, p).rotateX(-Math.PI / 2)), mat(cor)); m.position.set(x, y, z); m.receiveShadow = !fraco; cena.add(m) }
  plano(200, 200, '#7fae5f', 0, 0, -0.02)
  plano(84, 16, '#cfc9bd', 0, 0, 0.001); plano(16, 84, '#cfc9bd', 0, 0, 0.002) // calçadas
  plano(84, 10, '#4a4e57', 0, 0, 0.01); plano(10, 84, '#4a4e57', 0, 0, 0.012) // ruas
  for (let i = -40; i <= 40; i += 4) if (Math.abs(i) > 9) { plano(2, 0.18, '#f4d35e', i, 0, 0.03); plano(0.18, 2, '#f4d35e', 0, i, 0.03) }
  for (const s of [-1, 1]) for (let k = -4; k <= 4; k += 1.6) { plano(2.6, 0.7, '#f5f5f5', s * 7, k, 0.035); plano(0.7, 2.6, '#f5f5f5', k, s * 7, 0.035) }

  // Praça (quadrante -x -z)
  plano(24, 24, '#d8c9a8', -24, -22, 0.005)
  cil(3, 0.6, '#b9b4aa', -28, 0.3, -24); cil(2.6, 0.1, '#5ab0d8', -28, 0.62, -24); cil(0.3, 2, '#b9b4aa', -28, 1.3, -24); bloquear(-28, -24, 5, 5)
  predio(-36, -12, 7, 9, 8, '#d98a5f'); predio(-14, -37, 9, 12, 7, '#7d8fb3'); predio(-36, -38, 7, 7, 7, '#c9a227')
  predio(-37, 14, 6, 8, 9, '#6f9d8c'); predio(37, 14, 6, 10, 9, '#9a7aa0'); predio(37, -12, 6, 7, 7, '#c98a5a')
  predio(15, -39, 12, 9, 5, '#e7dfc9', 'PREFEITURA'); for (const i of [-4, -1.5, 1.5, 4]) cil(0.35, 5, '#f4f1ea', 15 + i, 2.5, -35.8)
  predio(-20, 40, 16, 6.5, 5, '#e3a857', 'ESCOLA MUNICIPAL')
  predio(30, -33, 11, 7, 7, '#e9f1f4', 'UNIDADE DE SAÚDE'); caixa(0.5, 1.8, 0.1, '#c0392b', 34, 5.6, -29.4); caixa(1.8, 0.5, 0.1, '#c0392b', 34, 5.6, -29.4)
  predio(39, -22, 4, 5, 10, '#6c7fa8', 'BIBLIOTECA')
  predio(14, 39, 8, 8, 6, '#8fa86f'); predio(34, 40, 7, 6, 5, '#d4766b')
  // Rampa e bicicleta da missão 6
  const rampa = caixa(3, 0.25, 3, '#9aa0a6', 27.5, 0.1, -28); rampa.rotation.x = 0.07
  function bicicleta(pai, x, z) { const g = new THREE.Group(); g.position.set(x, 0, z); pai.add(g)
    for (const dx of [-0.55, 0.55]) { const r = por(new THREE.Mesh(geo('roda', () => new THREE.TorusGeometry(0.38, 0.05, 6, 16)), mat('#222')), dx, 0.42, 0, g); r.rotation.y = 0 }
    caixa(1, 0.07, 0.07, '#d62828', 0, 0.62, 0, g); caixa(0.07, 0.6, 0.07, '#d62828', 0.5, 0.75, 0, g); caixa(0.3, 0.07, 0.15, '#222', -0.3, 0.85, 0, g); return g }
  bicicleta(cena, 26.4, -26.4)
  // Muro da escola (missão 2)
  caixa(10, 2.2, 0.4, '#e9e4d8', -28, 1.1, 27.5); bloquear(-28, 27.5, 10, 0.4)
  // Ponto de ônibus
  caixa(4, 0.15, 1.6, '#12306b', 13, 2.6, -9.5); for (const dx of [-1.8, 1.8]) cil(0.08, 2.6, '#555', 13 + dx, 1.3, -10.2); caixa(3, 0.15, 0.6, '#8a5a33', 13, 0.6, -9.9)
  const pt = texto('PONTO DE ÔNIBUS', 3.6, 0.5); pt.position.set(13, 2.95, -8.68); cena.add(pt)
  // Parque: banco quebrado e brinquedos
  plano(20, 18, '#93c46b', 27, 25, 0.006)
  caixa(0.8, 0.12, 0.6, '#8a5a33', 27.2, 0.6, 25.6).rotation.z = 0.5; caixa(1, 0.12, 0.6, '#8a5a33', 28.8, 0.55, 25.6); caixa(0.04, 0.3, 0.04, '#ddd', 28.3, 0.75, 25.6)
  // Terminal digital (missão 10)
  caixa(0.4, 1.5, 0.9, '#1f2a44', 35.6, 0.75, -22); caixa(0.05, 0.5, 0.7, '#7ef0ff', 35.38, 1.25, -22)

  // Árvores, postes, bancos e lixeiras (geometrias e materiais compartilhados)
  const arvores = [[-18, -12], [-34, -22], [-20, -30], [-34, -30], [-12, -28], [-12, -14], [20, 32], [34, 24], [22, 18], [36, 32], [18, 24], [-12, 14], [-14, 20], [-38, 28], [12, 26], [22, -14], [20, -20], [-9, -38], [9, 14], [-24, 14]]
  for (const [x, z] of arvores.slice(0, fraco ? 12 : 20)) { cil(0.25, 1.8, '#7a5230', x, 0.9, z); esfera(1.6, '#3f8f4a', x, 2.9, z); esfera(1.1, '#56a95a', x + 0.6, 3.6, z + 0.3); bloquear(x, z, 0.6, 0.6) }
  for (const d of [-32, -18, 18, 32]) for (const [x, z] of [[d, 6.6], [d, -6.6], [6.6, d], [-6.6, d]]) { cil(0.08, 4, '#3b3f46', x, 2, z); esfera(0.22, '#fff3b0', x, 4.1, z) }
  for (const [x, z] of [[-22, -12], [-22, -30], [24, 30], [-10, 12]]) { caixa(2, 0.15, 0.6, '#8a5a33', x, 0.55, z); caixa(2, 0.6, 0.12, '#8a5a33', x, 0.95, z - 0.3); bloquear(x, z, 2, 0.7) }
  for (const [x, z] of [[-18, -14], [10, -10], [20, 20]]) { cil(0.35, 0.9, '#2f855a', x, 0.45, z); cil(0.4, 0.1, '#1c4532', x, 0.95, z); bloquear(x, z, 0.7, 0.7) }
  // Semáforos
  const luzes = { carro: [], pedestre: [] }
  const luz = () => new THREE.MeshBasicMaterial({ color: '#333' })
  for (const [x, z] of [[8.6, 6], [-8.6, -6], [-6, 8.6], [6, -8.6]]) {
    cil(0.1, 3.4, '#2d3036', x, 1.7, z); caixa(0.45, 1.2, 0.45, '#1a1c20', x, 3.8, z)
    const vm = luz(), vd = luz()
    por(new THREE.Mesh(geo('luz', () => new THREE.SphereGeometry(0.17, 8, 8)), vm), x, 4.1, z + (z > 0 ? -0.2 : 0.2))
    por(new THREE.Mesh(geo('luz', () => new THREE.SphereGeometry(0.17, 8, 8)), vd), x, 3.5, z + (z > 0 ? -0.2 : 0.2))
    luzes.carro.push([vm, vd])
  }

  // Semáforos de pedestre: boneco vermelho parado ou verde andando, nas duas pontas de cada faixa
  function boneco(cor, andar) {
    const c = document.createElement('canvas'); c.width = c.height = 64
    const g = c.getContext('2d'); g.fillStyle = '#111317'; g.fillRect(0, 0, 64, 64); g.strokeStyle = g.fillStyle = cor; g.lineWidth = 7; g.lineCap = 'round'
    g.beginPath(); g.arc(32, 12, 7, 0, 7); g.fill()
    const linhas = andar ? [[32, 22, 30, 39], [30, 39, 19, 56], [30, 39, 43, 55], [31, 27, 18, 36], [31, 27, 45, 34]] : [[32, 22, 32, 40], [32, 40, 25, 57], [32, 40, 39, 57], [32, 27, 20, 37], [32, 27, 44, 37]]
    for (const [a, b, d, e] of linhas) { g.beginPath(); g.moveTo(a, b); g.lineTo(d, e); g.stroke() }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex
  }
  const pare = boneco('#ff3b30', false), siga = boneco('#34ff6a', true)
  const pedX = new THREE.MeshBasicMaterial({ map: pare }), pedZ = new THREE.MeshBasicMaterial({ map: pare }) // faixas sobre a rua x e sobre a rua z
  for (const s of [-1, 1]) for (const lado of [-1, 1]) {
    for (const [x, z, giro, material] of [[s * 8.9, lado * 5.6, lado > 0 ? Math.PI : 0, pedX], [lado * 5.6, s * 8.9, lado > 0 ? -Math.PI / 2 : Math.PI / 2, pedZ]]) {
      cil(0.06, 2.4, '#2d3036', x, 1.2, z)
      const g = new THREE.Group(); g.position.set(x, 2.65, z); g.rotation.y = giro; cena.add(g)
      caixa(0.56, 0.56, 0.14, '#2d3036', 0, 0, 0, g)
      por(new THREE.Mesh(geo('ped', () => new THREE.PlaneGeometry(0.5, 0.5)), material), 0, 0, 0.08, g)
    }
  }

  // Pessoas
  const peles = ['#f1c9a5', '#c98e62', '#8d5a3b', '#6b4029'], roupas = ['#2b6cb0', '#c53030', '#6b46c1', '#2f855a', '#dd6b20', '#319795']
  function pessoa(x, z, i, alt = 1) { const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(alt); cena.add(g)
    cil(0.12, 0.8, '#2d3748', -0.15, 0.4, 0, g); cil(0.12, 0.8, '#2d3748', 0.15, 0.4, 0, g)
    cil(0.26, 0.8, roupas[i % 6], 0, 1.2, 0, g, 0.34); esfera(0.26, peles[i % 4], 0, 1.9, 0, g); esfera(0.2, '#2b1d16', 0, 2.05, -0.06, g); return g }
  ;[[-9, 25, 0, 0.8], [-8.4, 26.4, 1, 0.8], [-11.6, 26.6, 2, 0.8], [-21.4, -20.4, 3, 0.75], [-18.8, -20.6, 4, 0.75], [-19.4, -21.8, 5, 0.75], [13.6, -9.2, 2, 1], [24.6, -25, 1, 1], [-24.5, 25.5, 4, 0.8], [16.2, -29.5, 5, 1], [-16.6, 33, 1, 0.85]].forEach(([x, z, i, a]) => pessoa(x, z, i, a))
  cil(0.5, 0.08, '#222', 24.6, 0.5, -25).rotation.z = Math.PI / 2 // cadeira de rodas
  const andando = [[-30, 7.2, 1, 0], [20, -7.2, 2, 1], [7.2, 24, 3, 2], [-7.2, -20, 4, 3]].map(([x, z, i, eixo]) => ({ g: pessoa(x, z, i), eixo: eixo < 2 ? 'x' : 'z', v: i % 2 ? 1.1 : -1.1 }))

  // Veículos em rotas fixas: param no semáforo e antes de chegar perto de quem está na rua (ninguém é atropelado)
  function veiculo(cor, comp, alt, eixo, faixa, sentido, ini) {
    const g = new THREE.Group(); cena.add(g)
    caixa(comp, alt, 2, cor, 0, alt / 2 + 0.45, 0, g); caixa(comp * (comp > 5 ? 0.92 : 0.55), 0.6, 2.04, '#a9d3ee', -0.1, alt + (comp > 5 ? -0.2 : 0.75), 0, g)
    if (comp <= 5) caixa(comp * 0.5, 0.12, 1.9, cor, -0.1, alt + 1.1, 0, g)
    for (const dx of [-comp / 2 + 0.8, comp / 2 - 0.8]) for (const dz of [-1, 1]) cil(0.45, 0.25, '#17181b', dx, 0.45, dz, g).rotation.x = Math.PI / 2
    if (eixo === 'z') g.rotation.y = Math.PI / 2
    return { g, comp, eixo, faixa, sentido, p: ini }
  }
  const carros = [veiculo('#e53e3e', 3.8, 0.9, 'x', 2.4, 1, -30), veiculo('#ecc94b', 7, 2.2, 'x', -2.4, -1, 20), veiculo('#3182ce', 3.8, 0.9, 'z', -2.4, 1, 10), veiculo('#edf2f7', 3.8, 0.9, 'z', 2.4, -1, 35)]

  // Marcadores das missões, placas de informação e lixo recolhível
  const alvos = []
  missoes.forEach((m) => {
    const g = new THREE.Group(); g.position.set(m.x, 0, m.z); cena.add(g)
    const anel = por(new THREE.Mesh(geo('anel', () => new THREE.TorusGeometry(1, 0.08, 8, 28).rotateX(Math.PI / 2)), new THREE.MeshBasicMaterial({ color: '#ffb000' })), 0, 0.1, 0, g)
    const gema = por(new THREE.Mesh(geo('gema', () => new THREE.OctahedronGeometry(0.4)), new THREE.MeshBasicMaterial({ color: '#ffb000' })), 0, 3, 0, g)
    const rotulo = new THREE.Sprite(new THREE.SpriteMaterial({ map: texto(`${m.id}. ${m.nome}`, 4, 0.6).material.map })); rotulo.scale.set(3.2, 0.48, 1); rotulo.position.y = 3.8; g.add(rotulo)
    alvos.push({ tipo: 'missao', id: m.id, x: m.x, z: m.z, g, anel, gema, rotulo, feito: false })
  })
  placas.forEach(([x, z], i) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); cena.add(g); cil(0.07, 1.4, '#555', 0, 0.7, 0, g)
    const f = texto('i', 0.8, 0.8, '#0e7c86'); f.material.side = THREE.DoubleSide; f.position.y = 1.7; g.add(f)
    alvos.push({ tipo: 'placa', id: i + 1, x, z, g, giro: f, feito: false })
  })
  LIXO.forEach(([x, z], i) => { const g = new THREE.Group(); g.position.set(x, 0, z); cena.add(g); esfera(0.25, '#e2e8f0', 0, 0.25, 0, g); cil(0.12, 0.4, '#c53030', 0.3, 0.12, 0.1, g).rotation.z = 1.4
    alvos.push({ tipo: 'lixo', id: i + 1, x, z, g, feito: false }) })

  // Guia do objetivo: facho de luz no local e seta no chão, à frente do jogador
  const facho = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 28, 12, 1, true), new THREE.MeshBasicMaterial({ color: '#ffb000', transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide }))
  facho.position.y = 18; facho.visible = false; cena.add(facho)
  const forma = new THREE.Shape([[0, 0.7], [0.55, 0], [0.2, 0], [0.2, -0.6], [-0.2, -0.6], [-0.2, 0], [-0.55, 0]].map(([x, y]) => new THREE.Vector2(x, y)))
  const seta = new THREE.Mesh(new THREE.ShapeGeometry(forma).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffb000', transparent: true, opacity: 0.9, depthTest: false, side: THREE.DoubleSide }))
  seta.renderOrder = 9; seta.visible = false; cena.add(seta)
  let alvoId = null

  // Jogador: começa na praça central, olhando para o norte
  const eu = { x: -9, z: -10, yaw: 0.9, pitch: 0, mx: 0, mz: 0 }
  const teclas = new Set()
  let parado = false, perto = null, raf, antes = performance.now(), t = 0, alertou = 0, naPista = false, distancia = null
  const livre = (x, z) => Math.abs(x) < LIMITE && Math.abs(z) < LIMITE && !solidos.some(([a, b, c, d]) => x > a - 0.4 && x < c + 0.4 && z > b - 0.4 && z < d + 0.4)
  const naRua = () => Math.abs(eu.x) < 5 || Math.abs(eu.z) < 5
  const CODIGOS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']
  const baixou = (e) => { if (CODIGOS.includes(e.code) && !parado) { teclas.add(e.code); e.preventDefault() } }
  const subiu = (e) => teclas.delete(e.code)
  const soltar = () => teclas.clear()
  window.addEventListener('keydown', baixou); window.addEventListener('keyup', subiu); window.addEventListener('blur', soltar)
  let arr = null
  const tela = renderer.domElement
  tela.style.touchAction = 'none'
  tela.addEventListener('pointerdown', (e) => { arr = { x: e.clientX, y: e.clientY, id: e.pointerId }; tela.setPointerCapture(e.pointerId) })
  tela.addEventListener('pointermove', (e) => { if (!arr || e.pointerId !== arr.id || parado) return; eu.yaw += (e.clientX - arr.x) * 0.005; eu.pitch = Math.max(-0.7, Math.min(0.7, eu.pitch + (e.clientY - arr.y) * 0.004)); arr.x = e.clientX; arr.y = e.clientY })
  tela.addEventListener('pointerup', () => { arr = null }); tela.addEventListener('pointercancel', () => { arr = null })
  const medir = () => { const w = el.clientWidth || 300, h = el.clientHeight || 300; renderer.setSize(w, h); camera.aspect = w / h; camera.fov = w < h ? 82 : 68; camera.updateProjectionMatrix() }
  const ro = new ResizeObserver(medir); ro.observe(el); medir()

  function passo(dt) {
    t += dt
    const verde = t % 16 < 9 // verde para os carros da rua x; a rua z recebe o contrário
    luzes.carro.forEach(([vm, vd], i) => { const v = i < 2 ? verde : !verde; vm.color.set(v ? '#3a1010' : '#ff3b30'); vd.color.set(v ? '#34ff6a' : '#0d2b16') })
    const fase = t % 16, verdeX = fase >= 10 && fase < 14.5, verdeZ = fase >= 1 && fase < 7 // verde do pedestre para cruzar cada rua
    const pisca = (ini, fim) => fase >= fim && fase < fim + 1.5 && Math.floor(t * 4) % 2 === 0
    pedX.map = verdeX || pisca(10, 14.5) ? siga : pare
    pedZ.map = verdeZ || pisca(1, 7) ? siga : pare
    if (!parado) {
      const giro = (teclas.has('ArrowRight') ? 1 : 0) - (teclas.has('ArrowLeft') ? 1 : 0)
      eu.yaw -= giro * 2 * dt
      const frente = (teclas.has('KeyW') || teclas.has('ArrowUp') ? 1 : 0) - (teclas.has('KeyS') || teclas.has('ArrowDown') ? 1 : 0) - eu.mz
      const lado = (teclas.has('KeyD') ? 1 : 0) - (teclas.has('KeyA') ? 1 : 0) + eu.mx
      const f = Math.max(-1, Math.min(1, frente)), l = Math.max(-1, Math.min(1, lado)), vel = 7 * dt
      const dx = (-Math.sin(eu.yaw) * f + Math.cos(eu.yaw) * l) * vel, dz = (-Math.cos(eu.yaw) * f - Math.sin(eu.yaw) * l) * vel
      if (livre(eu.x + dx, eu.z)) eu.x += dx
      if (livre(eu.x, eu.z + dz)) eu.z += dz
      // Níveis de trânsito: ao pisar na pista, avisa se foi fora da faixa ou com o sinal aberto para os carros (sem tirar pontos)
      if (travessia) {
        const emX = Math.abs(eu.z) < 5 && Math.abs(eu.x) >= 5, emZ = Math.abs(eu.x) < 5 && Math.abs(eu.z) >= 5, pista = emX || emZ || naRua()
        if (pista && !naPista) {
          const longe = emX ? Math.abs(eu.x) : Math.abs(eu.z), naFaixa = longe > 5.4 && longe < 8.6
          const tipo = !(emX || emZ) || !naFaixa ? 'faixa' : (emX ? verdeX || pisca(10, 14.5) : verdeZ || pisca(1, 7)) ? null : 'sinal'
          if (tipo && t - alertou > 8) { alertou = t; aoAlertar?.(tipo) }
        }
        naPista = pista
      }
    }
    for (const c of carros) {
      const antesP = c.p, aberto = c.eixo === 'x' ? verde : !verde
      let anda = !parado
      const pare = -c.sentido * (8.8 + c.comp / 2) // linha de parada antes da faixa
      if (!aberto && (pare - antesP) * c.sentido >= 0 && (pare - antesP) * c.sentido < 0.4) anda = false
      const ex = c.eixo === 'x' ? eu.x : eu.z, ey = c.eixo === 'x' ? eu.z : eu.x, dist = (ex - c.p) * c.sentido - c.comp / 2
      if (Math.abs(ey - c.faixa) < 1.8 && dist > -0.5 && dist < 7) { anda = false; if (t - alertou > 8 && !parado) { alertou = t; aoAlertar?.() } }
      if (carros.some((o) => o !== c && o.eixo === c.eixo && o.faixa === c.faixa && (o.p - c.p) * c.sentido > 0 && (o.p - c.p) * c.sentido < 8)) anda = false
      if (anda) c.p += c.sentido * 7 * dt
      if (c.p * c.sentido > 48) c.p = -48 * c.sentido
      c.g.position.set(c.eixo === 'x' ? c.p : c.faixa, 0, c.eixo === 'x' ? c.faixa : c.p)
      if (c.sentido < 0) c.g.rotation.y = c.eixo === 'x' ? Math.PI : Math.PI / 2
    }
    for (const a of andando) { a.g.position[a.eixo] += a.v * dt; if (Math.abs(a.g.position[a.eixo]) > 36 || Math.abs(a.g.position[a.eixo]) < 10) a.v = -a.v; a.g.rotation.y = a.eixo === 'x' ? Math.sign(a.v) * Math.PI / 2 : a.v > 0 ? 0 : Math.PI }
    let novo = null, melhor = 0
    for (const a of alvos) {
      if (a.gema) { a.gema.rotation.y += dt * 2; a.anel.scale.setScalar(1 + Math.sin(t * 3) * 0.08) }
      if (a.giro) a.giro.rotation.y += dt
      if (a.tipo === 'lixo' && a.feito) continue
      const d = Math.hypot(a.x - eu.x, a.z - eu.z)
      if (a.rotulo) a.rotulo.visible = a.gema.visible = d > 6 // de perto, o nome aparece no botão e o letreiro não cobre a tela
      const peso = d >= 3 ? d : a.tipo !== 'missao' ? d : a.id === alvoId ? d - 6 : d - 3 // a missão do objetivo tem preferência
      if (d < 3 && (!novo || peso < melhor)) { melhor = peso; novo = a }
    }
    const alvo = alvos.find((a) => a.tipo === 'missao' && a.id === alvoId)
    distancia = alvo ? Math.hypot(alvo.x - eu.x, alvo.z - eu.z) : null
    facho.visible = !!alvo && distancia > 4; seta.visible = !!alvo && distancia > 4
    if (alvo) {
      const rumo = Math.atan2(eu.x - alvo.x, eu.z - alvo.z)
      facho.position.set(alvo.x, 18, alvo.z)
      seta.position.set(eu.x - Math.sin(eu.yaw) * 4.2, 0.35, eu.z - Math.cos(eu.yaw) * 4.2); seta.rotation.y = rumo
    }
    if (novo !== perto) { perto = novo; aoAproximar?.(novo && { tipo: novo.tipo, id: novo.id }) }
    camera.position.set(eu.x, 2, eu.z); camera.rotation.set(eu.pitch, eu.yaw, 0)
  }
  const quadro = (agora) => { const dt = Math.min(0.05, (agora - antes) / 1000); antes = agora; passo(dt); renderer.render(cena, camera); aoQuadro?.(eu, alvos, distancia); raf = requestAnimationFrame(quadro) }
  raf = requestAnimationFrame(quadro)

  return {
    eu,
    objetivo(id) { alvoId = id },
    pausar(v) { parado = v; if (v) teclas.clear() },
    marcar(tipo, ids) { for (const a of alvos) if (a.tipo === tipo && ids.includes(a.id)) { a.feito = true; if (tipo === 'lixo') a.g.visible = false; if (tipo === 'missao') { a.gema.material.color.set('#22c55e'); a.anel.material.color.set('#22c55e') } } },
    destruir() {
      cancelAnimationFrame(raf); ro.disconnect()
      window.removeEventListener('keydown', baixou); window.removeEventListener('keyup', subiu); window.removeEventListener('blur', soltar)
      cena.traverse((o) => { o.geometry?.dispose(); for (const m of [].concat(o.material || [])) { m.map?.dispose(); m.dispose() } })
      renderer.dispose(); renderer.forceContextLoss(); tela.remove()
    },
  }
}
