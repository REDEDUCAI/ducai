// Mundo do museu em Three.js: o salão onde se caminha e o "dentro do quadro".
import * as THREE from 'three'

// céu (alto, horizonte), chão, luz das molduras, partícula [cor, tamanho, queda], enfeite, som do salão
export const CENARIOS = {
  estrelas: ['#05030f', '#2a1a5e', '#140d33', '#ffd76a', ['#ffffff', .09, 0], 'ilhas', 'caixinha'],
  aguas: ['#02131f', '#0e7490', '#06415a', '#7dd3fc', ['#bae6fd', .12, -.4], 'arcos', 'agua'],
  palco: ['#0d0208', '#4a0d1e', '#2b0a12', '#fbbf24', ['#fde68a', .08, .5], 'cortinas', 'cordas'],
  jardim: ['#7dd3fc', '#fbcfe8', '#3f7d3a', '#f472b6', ['#f9a8d4', .16, .45], 'arvores', 'passaros'],
  neve: ['#0b1b33', '#8fb3d9', '#dbeafe', '#93c5fd', ['#ffffff', .12, .6], 'arvores', 'ninar'],
  festa: ['#1b0736', '#c2410c', '#3b1d5a', '#fb7185', ['#fde047', .14, .7], 'lanternas', 'circo'],
  deserto: ['#1e3a8a', '#fdba74', '#c2843f', '#fde68a', ['#fcd9a0', .07, .05], 'colunas', 'areia'],
  floresta: ['#03140c', '#14532d', '#0b2a17', '#a3e635', ['#d9f99d', .11, -.15], 'arvores', 'floresta'],
  chuva: ['#0b1020', '#475569', '#1e293b', '#a5b4fc', ['#93c5fd', .07, 3.5], 'colunas', 'chuva'],
  aurora: ['#020617', '#0f766e', '#0b1f2a', '#c4b5fd', ['#a7f3d0', .1, -.2], 'ilhas', 'sinos'],
  mar: ['#0c4a6e', '#fdba74', '#075985', '#fef3c7', ['#ffffff', .07, -.1], 'arcos', 'mar'],
}
export const POSICOES = [-2, -1, 0, 1, 2].map((i) => { const a = i * .62; return { a, x: Math.sin(a) * 9, z: -Math.cos(a) * 9 } })

const acaso = (a, b) => a + Math.random() * (b - a)
function particulas(cor, tam, queda, n, raio, alto) {
  const p = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) p.set([acaso(-raio, raio), acaso(0, alto), acaso(-raio, raio)], i * 3)
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3))
  const o = new THREE.Points(g, new THREE.PointsMaterial({ color: cor, size: tam, transparent: true, opacity: .85, depthWrite: false }))
  o.frustumCulled = false
  o.userData.cair = (dt, t) => {
    for (let i = 0; i < n; i++) {
      p[i * 3 + 1] -= queda * dt
      p[i * 3] += Math.sin(t + i) * .004
      if (p[i * 3 + 1] < 0) p[i * 3 + 1] = alto; else if (p[i * 3 + 1] > alto) p[i * 3 + 1] = 0
    }
    g.attributes.position.needsUpdate = true
  }
  return o
}
const malha = (geo, cor, extra) => new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: cor, ...extra }))

function enfeitar(cena, tipo, chao, luz) {
  const moveis = []
  const por = (o, x, y, z) => { o.position.set(x, y, z); cena.add(o); return o }
  const sombra = (c, f) => new THREE.Color(c).multiplyScalar(f)
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2 + .1, r = acaso(14, 22), x = Math.sin(a) * r, z = Math.cos(a) * r
    if (tipo === 'colunas') { por(malha(new THREE.CylinderGeometry(.5, .6, 7, 8), sombra(luz, i % 2 ? .45 : .6)), x, 3.5, z); por(malha(new THREE.BoxGeometry(1.5, .4, 1.5), sombra(luz, .7)), x, 7.2, z) }
    else if (tipo === 'arvores') { por(malha(new THREE.CylinderGeometry(.18, .3, 2.4, 6), '#4a2c17'), x, 1.2, z); por(malha(new THREE.ConeGeometry(acaso(1.2, 2), acaso(3, 5), 7), sombra(chao === '#dbeafe' ? '#14532d' : luz, acaso(.35, .7))), x, 4, z) }
    else if (tipo === 'arcos') moveis.push(por(malha(new THREE.TorusGeometry(acaso(2, 3.5), .18, 8, 24, Math.PI), sombra(luz, .6)), x, 0, z)), moveis.at(-1).lookAt(0, 0, 0)
    else if (tipo === 'cortinas') por(malha(new THREE.CylinderGeometry(1.4, 1.4, 11, 10, 1, true), sombra('#7f1d1d', i % 2 ? .8 : 1.1), { side: THREE.DoubleSide }), Math.sin(a) * 17, 5.5, Math.cos(a) * 17)
    else if (tipo === 'lanternas') moveis.push(por(malha(new THREE.SphereGeometry(.45, 10, 8), ['#f97316', '#e11d48', '#facc15', '#8b5cf6'][i % 4]), x * .7, acaso(4.5, 8), z * .7))
    else { // ilhas flutuantes e portais
      const ilha = por(new THREE.Group(), x, acaso(1, 9), z)
      const pedra = malha(new THREE.DodecahedronGeometry(acaso(.6, 1.6)), sombra(luz, acaso(.18, .4))); pedra.scale.y = .6; ilha.add(pedra)
      if (i % 4 === 0) ilha.add(malha(new THREE.TorusGeometry(1.8, .06, 6, 32), luz))
      moveis.push(ilha)
    }
  }
  return (t) => moveis.forEach((o, i) => { if (tipo !== 'arcos') o.position.y += Math.sin(t * .7 + i) * .004; if (tipo === 'ilhas') o.rotation.y = t * .1 + i })
}

function placa(texto) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96
  const x = c.getContext('2d')
  x.fillStyle = 'rgba(10,8,25,.82)'; x.fillRect(0, 0, 512, 96)
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 34px sans-serif'
  x.fillText(texto, 256, 48, 490)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  return malha(new THREE.PlaneGeometry(2.6, .49), '#ffffff', { map: t, transparent: true })
}

// Dentro do quadro: a tela vira um relevo que se mexe; o que está perto "salta" e acompanha o olhar
const VERT = `attribute float alto; uniform float relevo, t, onda; varying vec2 v;
void main(){ v = uv; vec3 p = position; p.z += alto * relevo + sin(p.x * 2.2 + t * 1.6) * onda * (1.0 - uv.y) * .12; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`
const FRAG = `uniform sampler2D mapa; uniform float t, onda, brilho; varying vec2 v;
void main(){ vec2 q = v; q.x += sin(q.y * 38.0 + t * 1.8) * .0035 * onda * (1.0 - smoothstep(.3, .65, q.y));
vec3 c = texture2D(mapa, q).rgb; gl_FragColor = vec4(c * brilho, 1.0); }`
export function alturaEm(u, v, relevo) { // u, v a partir do alto à esquerda
  let h = .25 * v // o que está embaixo costuma estar mais perto
  for (const [x, y, rx, ry, d] of relevo) {
    const r = Math.hypot((u - x) / rx, (v - y) / ry), s = Math.min(1, Math.max(0, (1.35 - r) / .7))
    h = Math.max(h, d * s * s * (3 - 2 * s))
  }
  return h
}

export function criarMundo(tela, sala, obras, avisar) {
  const [topo, horizonte, chao, luz, [corP, tamP, queda], enfeite] = CENARIOS[sala.cenario]
  const renderer = new THREE.WebGLRenderer({ canvas: tela, antialias: devicePixelRatio < 2, powerPreference: 'low-power' })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  const camera = new THREE.PerspectiveCamera(65, 1, .1, 100)
  const carregador = new THREE.TextureLoader()

  // ----- salão -----
  const salao = new THREE.Scene()
  const ceu = new THREE.SphereGeometry(60, 24, 16), cores = []
  const a = new THREE.Color(horizonte), b = new THREE.Color(topo)
  for (let i = 0; i < ceu.attributes.position.count; i++) { const k = Math.max(0, ceu.attributes.position.getY(i) / 60); const c = a.clone().lerp(b, Math.min(1, k * 2)); cores.push(c.r, c.g, c.b) }
  ceu.setAttribute('color', new THREE.Float32BufferAttribute(cores, 3))
  salao.add(new THREE.Mesh(ceu, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false })))
  salao.fog = new THREE.Fog(horizonte, 16, 45)
  const piso = malha(new THREE.CircleGeometry(30, 48), chao); piso.rotation.x = -Math.PI / 2; salao.add(piso)
  for (const r of [4, 7, 12]) { const anel = malha(new THREE.RingGeometry(r, r + .05, 64), luz, { transparent: true, opacity: .35 }); anel.rotation.x = -Math.PI / 2; anel.position.y = .01; salao.add(anel) }
  const mexer = enfeitar(salao, enfeite, chao, luz)
  const chuva = particulas(corP, tamP, queda, 420, 16, 12); salao.add(chuva)

  const texturas = [], quadros = obras.map((o, i) => {
    const g = new THREE.Group(), p = POSICOES[i]
    g.position.set(p.x, 2.15, p.z); g.rotation.y = -p.a
    const moldura = malha(new THREE.BoxGeometry(1, 1, .1), luz), fundo = malha(new THREE.BoxGeometry(1, 1, .14), '#1c1206'), pintura = malha(new THREE.PlaneGeometry(1, 1), '#777777')
    pintura.position.z = .08; g.add(moldura, fundo, pintura)
    const nome = placa(`${i + 1}. ${o.titulo}`); nome.position.set(0, -1.6, .1); g.add(nome)
    const halo = malha(new THREE.RingGeometry(.9, 1.05, 40), luz, { transparent: true, side: THREE.DoubleSide })
    halo.rotation.x = -Math.PI / 2; halo.position.set(p.x * .72, .03, p.z * .72); salao.add(halo)
    texturas[i] = carregador.load(o.src, (t) => {
      t.colorSpace = THREE.SRGBColorSpace
      const k = t.image.width / t.image.height, w = Math.min(3.1, 2.4 * k), h = w / k
      pintura.material.map = t; pintura.material.color.set('#ffffff'); pintura.material.needsUpdate = true
      pintura.scale.set(w, h, 1); moldura.scale.set(w + .3, h + .3, 1); fundo.scale.set(w + .1, h + .1, 1)
    })
    g.userData = { i, halo, pintura, moldura }
    salao.add(g); return g
  })

  // ----- dentro do quadro -----
  const dentro = new THREE.Scene(); dentro.background = new THREE.Color('#05040a')
  let tela3d = null, po = null

  const eu = { x: 0, z: 2.5, giro: 0, olhar: 0 }
  const teclas = new Set()
  let voo = null, obra = -1, perto = -1, zoom = 1, pan = { x: 0, y: 0 }, mira = { x: 0, y: 0 }, t = 0, anterior = performance.now(), vivo = true

  function medir() {
    const w = tela.clientWidth || innerWidth, h = tela.clientHeight || innerHeight
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 78 : 62; camera.updateProjectionMatrix()
  }
  medir(); addEventListener('resize', medir)

  function quadro(agora) {
    if (!vivo) return
    requestAnimationFrame(quadro)
    const dt = Math.min(.05, (agora - anterior) / 1000); anterior = agora; t += dt
    if (obra === -1) {
      if (voo) {
        const k = Math.min(1, (voo.k += dt / 1.1)), s = k * k * (3 - 2 * k)
        eu.x = voo.de.x + (voo.para.x - voo.de.x) * s; eu.z = voo.de.z + (voo.para.z - voo.de.z) * s
        eu.giro = voo.de.giro + (voo.para.giro - voo.de.giro) * s; eu.olhar = voo.de.olhar * (1 - s)
        if (k === 1) voo = null
      } else {
        const frente = (teclas.has('f') ? 1 : 0) - (teclas.has('t') ? 1 : 0), lado = (teclas.has('e') ? 1 : 0) - (teclas.has('d') ? 1 : 0)
        eu.giro += lado * 1.8 * dt
        eu.x -= Math.sin(eu.giro) * frente * 4 * dt; eu.z -= Math.cos(eu.giro) * frente * 4 * dt
        const r = Math.hypot(eu.x, eu.z); if (r > 8.2) { eu.x *= 8.2 / r; eu.z *= 8.2 / r }
      }
      camera.position.set(eu.x, 1.7 + Math.sin(t * 1.4) * .025, eu.z); camera.rotation.set(eu.olhar, eu.giro, 0, 'YXZ')
      let melhor = -1, dist = 3.9
      quadros.forEach((q, i) => {
        const d = Math.hypot(q.position.x - eu.x, q.position.z - eu.z)
        if (d < dist) { melhor = i; dist = d }
        q.position.y = 2.15 + Math.sin(t + i * 1.7) * .06
        q.userData.halo.material.opacity = .45 + Math.sin(t * 3 + i) * .3
      })
      if (melhor !== perto) { perto = melhor; avisar(perto) }
      chuva.userData.cair(dt, t); mexer(t)
      renderer.render(salao, camera)
    } else if (tela3d) {
      const u = tela3d.material.uniforms
      u.t.value = t; u.relevo.value += (.95 - u.relevo.value) * Math.min(1, dt * 1.2); u.brilho.value += (1 - u.brilho.value) * Math.min(1, dt * 2)
      mira.x += (pan.x - mira.x) * .08; mira.y += (pan.y - mira.y) * .08
      const { w, h } = tela3d.userData, meio = Math.tan((camera.fov * Math.PI) / 360)
      const longe = Math.max(h / 2 / meio, (w / 2 / meio / camera.aspect) * (camera.aspect < 1 ? .86 : 1)) * 1.03 + .7
      const passeio = Math.sin(t * .35) * .22
      camera.position.set(mira.x * w * (.18 + .3 * (1 - 1 / zoom)) + passeio, mira.y * h * (.18 + .3 * (1 - 1 / zoom)) + Math.cos(t * .27) * .1, longe / zoom)
      camera.lookAt(mira.x * w * .5 * (1 - 1 / zoom), mira.y * h * .5 * (1 - 1 / zoom), .2)
      po.userData.cair(dt, t)
      renderer.render(dentro, camera)
    }
  }
  requestAnimationFrame(quadro)

  return {
    mover(tecla, ligado) { if (ligado) { teclas.add(tecla); voo = null } else teclas.delete(tecla) },
    olhar(dx, dy) {
      if (obra === -1) { voo = null; eu.giro += dx * .004; eu.olhar = Math.max(-.4, Math.min(.5, eu.olhar + dy * .003)) }
      else { pan.x = Math.max(-1, Math.min(1, pan.x - dx * .004)); pan.y = Math.max(-1, Math.min(1, pan.y + dy * .004)) }
    },
    zoom(f) { zoom = Math.max(1, Math.min(3.5, zoom * f)); if (zoom === 1) pan = { x: 0, y: 0 } },
    irPara(i) {
      const p = POSICOES[i]; let giro = -p.a
      giro += Math.round((eu.giro - giro) / (2 * Math.PI)) * 2 * Math.PI
      voo = { k: 0, de: { ...eu }, para: { x: p.x * .66, z: p.z * .66, giro } }
    },
    tocarEm(x, y) { // clique em um quadro do salão
      if (obra !== -1) return
      const r = tela.getBoundingClientRect(), raio = new THREE.Raycaster()
      raio.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1), camera)
      const i = quadros.findIndex((q) => raio.intersectObjects([q.userData.moldura, q.userData.pintura]).length)
      if (i >= 0) this.irPara(i)
    },
    entrar(o, poeira = corP) {
      this.sair(); obra = o.id; zoom = 1; pan = { x: 0, y: 0 }; mira = { x: 0, y: 0 }; teclas.clear()
      carregador.load(o.src, (tex) => {
        if (obra !== o.id) return tex.dispose()
        const k = tex.image.width / tex.image.height, w = k > 1 ? 5.4 : 4.6 * k, h = w / k
        const geo = new THREE.PlaneGeometry(w, h, 140, 140), uv = geo.attributes.uv
        const alto = new Float32Array(uv.count).map((_, i) => alturaEm(uv.getX(i), 1 - uv.getY(i), o.relevo) * Math.min(1, Math.min(uv.getX(i), 1 - uv.getX(i), uv.getY(i), 1 - uv.getY(i)) / .09))
        geo.setAttribute('alto', new THREE.BufferAttribute(alto, 1))
        const onda = ['mar', 'agua'].includes(o.som) ? 1 : ['vento', 'floresta'].includes(o.som) ? .35 : 0
        tela3d = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { mapa: { value: tex }, t: { value: 0 }, relevo: { value: 0 }, brilho: { value: 0 }, onda: { value: onda } } }))
        tela3d.userData = { w, h }
        po = particulas(o.som === 'chuva' ? '#bfdbfe' : poeira, o.som === 'chuva' ? .02 : .028, o.som === 'chuva' ? 3 : .08, 160, 3.2, 5)
        po.position.set(0, -2.5, 1.5); po.scale.z = .3
        dentro.add(tela3d, po)
      })
    },
    sair() {
      obra = -1
      if (tela3d) { dentro.remove(tela3d, po); tela3d.material.uniforms.mapa.value.dispose(); tela3d.material.dispose(); tela3d.geometry.dispose(); po.geometry.dispose(); po.material.dispose(); tela3d = po = null }
    },
    concluir() { salao.add(particulas('#fde047', .22, 1.2, 300, 10, 10), particulas('#f472b6', .18, .9, 200, 10, 10)); salao.children.slice(-2).forEach((c) => { const f = () => { if (vivo) { c.userData.cair(.016, t); requestAnimationFrame(f) } }; f() }) },
    fim() { vivo = false; removeEventListener('resize', medir); this.sair(); texturas.forEach((x) => x.dispose()); renderer.dispose() },
  }
}
