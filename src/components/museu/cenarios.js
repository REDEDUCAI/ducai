// Os demais cenários do museu, no mesmo padrão do jardim: tudo desenhado no aparelho, sem imagens baixadas.
import * as THREE from 'three'
import { semear, sorte, escolher, textura, bola, folhas, touceira, florzinhas, petala, sombra, espalhar, cruzado, morros } from './jardim'

const TAU = Math.PI * 2
const rgb = (c) => new THREE.Color(c)

const CEU_V = 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }'
const CEU_F = `varying vec3 d; uniform float t, nuvens, estrelas, aurora, halo; uniform vec3 baixo, meio, alto, astro, corNuvem, dir;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float r(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1,0)), f.x), mix(h(i + vec2(0,1)), h(i + 1.0), f.x), f.y); }
float nuvem(vec2 p){ return r(p) * .55 + r(p * 2.1) * .28 + r(p * 4.3) * .17; }
void main(){ vec3 n = normalize(d); float y = max(n.y, 0.0);
vec3 c = mix(baixo, meio, smoothstep(0.0, .2, y)); c = mix(c, alto, smoothstep(.16, .75, y));
float s = max(dot(n, dir), 0.0); c += astro * (smoothstep(.9986, .9990, s) + pow(s, 14.0) * halo);
if (estrelas > 0.0) { vec2 g = vec2(atan(n.x, n.z) * 90.0, n.y * 150.0); float e = h(floor(g)); float p = smoothstep(.45, .0, length(fract(g) - .5));
  c += vec3(step(.985, e) * p * (.6 + .4 * sin(t * 2.0 + e * 90.0)) * estrelas * smoothstep(.02, .2, y));
  c += vec3(.35, .3, .55) * estrelas * smoothstep(.45, .9, nuvem(n.xy * 5.0 + n.z * 2.0)) * smoothstep(.35, 0.0, abs(n.y - .35 - n.x * .3)) * .6; }
if (aurora > 0.0) { float a = atan(n.x, n.z); for (int i = 0; i < 3; i++) { float k = float(i);
  float base = .12 + k * .09 + .07 * sin(a * (3.0 + k) + t * .2 + k * 2.0); float v = smoothstep(base - .02, base + .02, n.y) * smoothstep(base + .3, base, n.y);
  c += mix(vec3(.1, .95, .55), vec3(.55, .3, .95), smoothstep(base, base + .25, n.y)) * v * (.35 + .65 * r(n.xz * 16.0 + vec2(k * 7.0, t * .25))) * .55 * aurora; } }
float m = smoothstep(.95 - nuvens * .55, 1.05 - nuvens * .3, nuvem(n.xz / (n.y + .22) * 1.7 + vec2(t * .008, 0.0))) * smoothstep(.02, .16, y);
gl_FragColor = vec4(mix(c, corNuvem, m * .85), 1.0); }`

// chão pintado em tela: cor de fundo, manchas e, conforme o tema, grãos, riscos, tábuas ou pedras
const solo = (fundo, manchas, tipo, repetir = 14) => textura(512, (x, n) => {
  x.fillStyle = fundo; x.fillRect(0, 0, n, n)
  for (let i = 0; i < 220; i++) bola(x, sorte(0, n), sorte(0, n), sorte(14, 46), sorte(8, 28), escolher(manchas))
  if (tipo === 'graos') for (let i = 0; i < 5000; i++) bola(x, sorte(0, n), sorte(0, n), sorte(.6, 1.8), sorte(.6, 1.8), escolher(['#ffffff55', '#00000022', '#ffffff22']))
  if (tipo === 'tabuas') for (let l = 0; l < 16; l++) {
    x.fillStyle = '#00000055'; x.fillRect(0, l * 32, n, 2)
    const emenda = sorte(0, n); x.fillRect(emenda, l * 32, 2, 32)
    for (let i = 0; i < 18; i++) { x.fillStyle = '#ffffff14'; x.fillRect(sorte(0, n), l * 32 + sorte(4, 28), sorte(30, 110), 1.5) }
  }
  if (tipo === 'lajes') for (let l = 0; l < 8; l++) for (let c = -1; c < 9; c++) {
    const px = c * 64 + (l % 2) * 32, py = l * 64
    x.strokeStyle = '#00000066'; x.lineWidth = 4; x.strokeRect(px + 2, py + 2, 60, 60)
    x.fillStyle = '#ffffff18'; x.fillRect(px + 6, py + 6, 52, 6)
  }
}, repetir)
const disco = (base, cores, desenho) => textura(512, (x, n) => { // centro do salão
  const m = n / 2
  bola(x, m, m, m, m, base)
  for (const [r, q] of [[235, 40], [180, 28], [125, 18]]) {
    x.strokeStyle = cores[0]; x.lineWidth = 4; x.beginPath(); x.arc(m, m, r, 0, TAU); x.stroke()
    for (let i = 0; i < q; i++) { const a = (i / q) * TAU; bola(x, m + Math.cos(a) * (r - 18), m + Math.sin(a) * (r - 18), 18, 7, cores[1 + (i % (cores.length - 1))], a) }
  }
  if (desenho === 'estrela') { x.fillStyle = cores[1]; x.beginPath(); for (let i = 0; i <= 16; i++) { const a = (i / 16) * TAU, r = i % 2 ? 35 : 95; x.lineTo(m + Math.sin(a) * r, m - Math.cos(a) * r) } x.fill() }
  else bola(x, m, m, 40, 40, cores[1])
})
const brilho = () => textura(128, (x) => {
  const g = x.createRadialGradient(64, 64, 2, 64, 64, 63); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.3, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)')
  x.fillStyle = g; x.fillRect(0, 0, 128, 128)
})

// ferramentas de montagem
function oficina(cena, quadros) {
  const moveis = []
  const liso = (cor, extra) => new THREE.MeshLambertMaterial({ color: cor, ...extra })
  const peca = (geo, material, x = 0, y = 0, z = 0, pai = cena) => { const m = new THREE.Mesh(geo, material); m.position.set(x, y, z); pai.add(m); return m }
  const chao = (geo, material, y) => { const m = peca(geo, material, 0, y, 0); m.rotation.x = -Math.PI / 2; return m }
  const mapaSombra = sombra(), mapaBrilho = brilho()
  const sombraEm = (x, z, tam) => { const m = chao(new THREE.PlaneGeometry(tam, tam), new THREE.MeshBasicMaterial({ map: mapaSombra, transparent: true, depthWrite: false }), .035); m.position.x = x; m.position.z = z }
  const luzEm = (x, y, z, tam, cor, opacidade = .8) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: mapaBrilho, color: cor, transparent: true, opacity: opacidade, depthWrite: false, blending: THREE.AdditiveBlending }))
    s.position.set(x, y, z); s.scale.setScalar(tam); cena.add(s); return s
  }
  const volta = (n, a, b, fazer) => { for (let i = 0; i < n; i++) { const v = (i / n) * TAU + sorte(-.08, .08), r = sorte(a, b); fazer(Math.sin(v) * r, Math.cos(v) * r, v, i) } }
  // evita que um objeto cubra um quadro
  const longe = (x, z, d = 2.8) => !quadros.some((q) => Math.hypot(q.x - x, q.z - z) < d)

  const cavaletes = (cor) => {
    const m = liso(cor)
    for (const q of quadros) {
      sombraEm(q.x, q.z, 3.4)
      for (const lado of [-1, 1]) {
        const p = peca(new THREE.CylinderGeometry(.06, .09, 2.3, 8), m, q.x * 1.025 + Math.cos(q.a) * lado * .85, 1.05, q.z * 1.025 + Math.sin(q.a) * lado * .85)
        p.rotation.set(0, -q.a, lado * .1)
      }
    }
  }
  const pinheiros = (n, a, b, verde, neve) => {
    const tronco = liso('#5b3a24'), copa = liso(verde, { flatShading: true }), branco = liso('#f4f8ff', { flatShading: true })
    volta(n, a, b, (x, z) => {
      const e = sorte(.8, 1.35)
      peca(new THREE.CylinderGeometry(.16 * e, .24 * e, 1.2 * e, 7), tronco, x, .6 * e, z)
      for (let i = 0; i < 4; i++) {
        const raio = (1.55 - i * .3) * e, y = (1.5 + i * .85) * e
        peca(new THREE.ConeGeometry(raio, 1.5 * e, 9), copa, x, y, z)
        if (neve) peca(new THREE.ConeGeometry(raio * .62, .75 * e, 9), branco, x, y + .42 * e, z)
      }
      sombraEm(x, z, 3.6 * e)
    })
  }
  const agua = (cor, clara, y, dentro, fora) => {
    const m = new THREE.ShaderMaterial({
      uniforms: { t: { value: 0 }, cor: { value: rgb(cor).convertLinearToSRGB() }, clara: { value: rgb(clara).convertLinearToSRGB() } },
      vertexShader: 'varying vec3 p; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); p = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `varying vec3 p; uniform float t; uniform vec3 cor, clara;
void main(){ float o = sin(p.x * 1.6 + t * 1.3 + sin(p.z * .7)) * sin(p.z * 2.1 - t + sin(p.x * .5)); float l = smoothstep(.55, .95, o);
float f = smoothstep(8.0, 55.0, length(p.xz)); gl_FragColor = vec4(mix(mix(cor, clara, l * .8 + .08 * o), clara, f * .65), 1.0); }`,
    })
    chao(new THREE.RingGeometry(dentro, fora, 96, 8), m, y)
    moveis.push((t) => { m.uniforms.t.value = t })
  }
  const tufos = (n, a, b, mapa, tons, alt, alt2, geo = cruzado()) => {
    const lista = []
    for (let i = 0; i < n; i++) { const v = sorte(0, TAU), r = sorte(a, b); lista.push([Math.sin(v) * r, 0, Math.cos(v) * r, sorte(alt, alt2), escolher(tons), 0, sorte(0, 3.1)]) }
    espalhar(cena, geo, mapa, lista)
  }
  const nuvemDeFolhas = (lista, x, y, z, rx, ry, n, tam, tons) => {
    for (let f = 0; f < n; f++) { const u = sorte(-1, 1), v = sorte(0, TAU), k = Math.cbrt(sorte()), s = Math.sqrt(1 - u * u); lista.push([x + Math.cos(v) * s * k * rx, y + u * k * ry, z + Math.sin(v) * s * k * rx, sorte(tam * .7, tam * 1.3), escolher(tons), sorte(-.6, .6), sorte(0, TAU), sorte(0, TAU)]) }
  }
  return { cena, quadros, moveis, liso, peca, chao, sombraEm, luzEm, volta, longe, cavaletes, pinheiros, agua, tufos, nuvemDeFolhas }
}

// céu [baixo, meio, alto], astro, direção do astro, nuvens, estrelas, aurora, halo; neblina [cor, perto, longe]; luzes [céu, chão, força, sol, força]
const TEMAS = {
  estrelas: { ceu: ['#3a2b6e', '#1a1248', '#05030f'], astro: '#fff4d0', dir: [-.5, .34, -.8], nuvens: 0, estrelas: 1, halo: .18, neblina: ['#241a52', 28, 85], luzes: ['#9d8cff', '#2a2050', 1.7, '#fff0c8', 1.1], montar(o) {
    o.chao(new THREE.CircleGeometry(60, 64), o.liso('#ffffff', { map: solo('#2a2358', ['#3a2f7a55', '#1b164055', '#4b3f8a33'], 'lajes', 30) }), 0)
    o.chao(new THREE.CircleGeometry(4, 64), o.liso('#ffffff', { map: disco('#161040', ['#ffd76a', '#ffd76a', '#9db4ff'], 'estrela'), transparent: true }), .02)
    morros(o.cena, 58, 8, '#1c1646', 2); morros(o.cena, 46, 4, '#120e30', 5)
    const pedra = o.liso('#8a7fc0'), ouro = o.liso('#d9a93c', { emissive: '#4a3300' })
    o.volta(14, 13, 15, (x, z) => { o.peca(new THREE.CylinderGeometry(.22, .3, 4.2, 10), pedra, x, 2.1, z); o.peca(new THREE.SphereGeometry(.34, 14, 10), ouro, x, 4.5, z); o.luzEm(x, 4.5, z, 2.2, '#ffd76a', .55) })
    const anel = o.peca(new THREE.TorusGeometry(14, .12, 8, 96), pedra, 0, 4.2, 0); anel.rotation.x = Math.PI / 2
    const planetas = [[-22, 12, -26, 2.6, '#e08a5a', 1], [26, 17, -18, 1.7, '#7fb6ff', 0], [18, 9, 28, 2, '#c58cff', 1]]
    for (const [x, y, z, r, cor, temAnel] of planetas) {
      const g = new THREE.Group(); g.position.set(x, y, z); o.cena.add(g)
      o.peca(new THREE.SphereGeometry(r, 24, 16), o.liso(cor, { fog: false }), 0, 0, 0, g)
      if (temAnel) o.peca(new THREE.TorusGeometry(r * 1.7, r * .09, 4, 48), o.liso('#f3e2b0', { fog: false }), 0, 0, 0, g).rotation.x = 1.2
      o.moveis.push((t) => { g.position.y = y + Math.sin(t * .3 + x) * .5; g.rotation.y = t * .1 })
    }
    o.cavaletes('#b08a3e')
  } },
  aguas: { ceu: ['#d8f1f0', '#8fd0e6', '#3b82c4'], astro: '#fff3c4', dir: [-.55, .42, -.72], nuvens: .55, halo: .25, neblina: ['#bfe3e8', 24, 78], luzes: ['#e0f7ff', '#1d5b66', 1.8, '#ffe8b8', 1.8], montar(o) {
    o.agua('#0f6f7f', '#a8e6e8', -.12, 0, 70)
    o.chao(new THREE.CircleGeometry(10.6, 80), o.liso('#ffffff', { map: solo('#a4713f', ['#b98a5455', '#7d522c44'], 'tabuas', 7) }), 0)
    o.chao(new THREE.CircleGeometry(2.8, 64), o.liso('#ffffff', { map: disco('#dff3ee', ['#0f6f7f', '#2b9a8c', '#e98fb0'], 'estrela'), transparent: true }), .02)
    const madeira = o.liso('#6b4527')
    o.volta(36, 10.5, 10.5, (x, z, v) => { if (!o.longe(x, z, 2.2)) return; o.peca(new THREE.CylinderGeometry(.1, .1, 1, 8), madeira, x, .4, z) })
    morros(o.cena, 60, 9, '#8fb8c4', 1.4); morros(o.cena, 48, 4.5, '#4f8f72', 4)
    const folha = o.liso('#3f8f4a', { side: THREE.DoubleSide }), rosa = o.liso('#f59ac0', { flatShading: true }), branca = o.liso('#fdf4f8', { flatShading: true })
    o.volta(90, 11.5, 24, (x, z, v, i) => {
      const r = sorte(.35, .8)
      o.peca(new THREE.CircleGeometry(r, 18, .5, 5.7), folha, x, -.08, z).rotation.set(-Math.PI / 2, 0, sorte(0, TAU))
      if (i % 3 === 0) for (let p = 0; p < 8; p++) { const g = (p / 8) * TAU; const petal = o.peca(new THREE.ConeGeometry(.09, .42, 5), i % 2 ? rosa : branca, x + Math.cos(g) * .15, .1, z + Math.sin(g) * .15); petal.rotation.set(Math.sin(g) * .9, 0, -Math.cos(g) * .9) }
    })
    o.tufos(420, 13, 30, touceira(), ['#c7e59a', '#9fcf7a', '#e2f0b0'], .7, 1.7)
    o.cavaletes('#6b4527')
  } },
  palco: { ceu: ['#2a0710', '#170409', '#070103'], astro: '#000000', dir: [0, 1, 0], nuvens: 0, neblina: ['#1a0509', 20, 55], luzes: ['#ffd9b0', '#3a0d14', 1.5, '#ffe2a8', 1.5], montar(o) {
    o.chao(new THREE.CircleGeometry(40, 64), o.liso('#ffffff', { map: solo('#7a4420', ['#8f552b66', '#4a250f55'], 'tabuas', 10) }), 0)
    o.chao(new THREE.CircleGeometry(3.2, 64), o.liso('#ffffff', { map: disco('#5a0f1c', ['#fbbf24', '#fbbf24', '#f4e2c0'], 'estrela'), transparent: true }), .02)
    const veludo = textura(256, (x, n) => { for (let i = 0; i < n; i++) { const k = .5 + .5 * Math.sin((i / n) * TAU * 6); x.fillStyle = `rgb(${Math.round(60 + 110 * k)},${Math.round(6 + 14 * k)},${Math.round(18 + 22 * k)})`; x.fillRect(i, 0, 1, n) } })
    veludo.wrapS = THREE.RepeatWrapping; veludo.repeat.set(9, 1)
    o.peca(new THREE.CylinderGeometry(17, 17, 12, 64, 1, true), o.liso('#ffffff', { map: veludo, side: THREE.BackSide }), 0, 6, 0)
    const ouro = o.liso('#d9a93c', { emissive: '#3a2600' })
    for (const y of [.25, 8.6]) o.peca(new THREE.TorusGeometry(16.8, y < 1 ? .25 : .5, 8, 96), ouro, 0, y, 0).rotation.x = Math.PI / 2
    const feixe = new THREE.MeshBasicMaterial({ color: '#ffd98a', transparent: true, opacity: .07, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })
    for (const q of o.quadros) {
      o.peca(new THREE.ConeGeometry(1.7, 6.2, 24, 1, true), feixe, q.x * .97, 4.2, q.z * .97)
      o.luzEm(q.x * .96, 7.3, q.z * .96, 1.6, '#ffe2a8', .9)
      const luz = o.chao(new THREE.CircleGeometry(1.7, 32), new THREE.MeshBasicMaterial({ color: '#ffd98a', transparent: true, opacity: .2, depthWrite: false }), .03); luz.position.x = q.x; luz.position.z = q.z
    }
    o.volta(40, 13.5, 13.5, (x, z, v) => { const c = o.liso('#8f1d2c'); o.peca(new THREE.BoxGeometry(1, .5, .8), c, x, .45, z).rotation.y = v; o.peca(new THREE.BoxGeometry(1, 1, .18), c, x * 1.03, .95, z * 1.03).rotation.y = v })
    o.cavaletes('#c99a3e')
  } },
  neve: { ceu: ['#e6eefb', '#a9c3e6', '#4a6fa8'], astro: '#fff6e0', dir: [-.5, .36, -.79], nuvens: .7, halo: .2, neblina: ['#d5e2f2', 20, 70], luzes: ['#eef5ff', '#7b93b8', 1.8, '#ffe9c8', 1.2], montar(o) {
    o.chao(new THREE.CircleGeometry(60, 64), o.liso('#ffffff', { map: solo('#e8eef8', ['#ffffff88', '#c4d3ea55', '#aebfdc33'], 'graos', 12) }), 0)
    o.chao(new THREE.RingGeometry(4.2, 6.4, 96), o.liso('#ffffff', { map: solo('#aab6c8', ['#c8d1df66', '#8c9ab055'], 'lajes', 6) }), .012)
    morros(o.cena, 62, 13, '#b9cbe6', 1); morros(o.cena, 52, 7, '#8ea6c8', 3.2)
    o.pinheiros(46, 13.5, 30, '#2f5d4a', true)
    const gelo = o.liso('#ffffff'), carvao = o.liso('#1f2430'), cenoura = o.liso('#f08a24'), pano = o.liso('#d93a4a')
    for (const a of [-2.3, .9, 2.6]) {
      const g = new THREE.Group(); g.position.set(Math.sin(a) * 12, 0, Math.cos(a) * 12); g.rotation.y = a + Math.PI; o.cena.add(g)
      o.peca(new THREE.SphereGeometry(.7, 18, 14), gelo, 0, .6, 0, g); o.peca(new THREE.SphereGeometry(.45, 18, 14), gelo, 0, 1.55, 0, g)
      for (const l of [-.15, .15]) o.peca(new THREE.SphereGeometry(.06, 8, 8), carvao, l, 1.68, .41, g)
      o.peca(new THREE.ConeGeometry(.08, .4, 8), cenoura, 0, 1.55, .6, g).rotation.x = Math.PI / 2
      o.peca(new THREE.TorusGeometry(.34, .09, 8, 20), pano, 0, 1.2, 0, g).rotation.x = Math.PI / 2
      o.sombraEm(g.position.x, g.position.z, 2)
    }
    o.cavaletes('#5b3a24')
  } },
  festa: { ceu: ['#e2711d', '#7a2a7a', '#170a3a'], astro: '#ffe9b0', dir: [.55, .32, -.77], nuvens: .15, estrelas: .7, halo: .2, neblina: ['#5a2458', 26, 80], luzes: ['#ffd1a8', '#3b1d5a', 1.9, '#ffb060', 1.3], montar(o) {
    o.chao(new THREE.CircleGeometry(60, 64), o.liso('#ffffff', { map: solo('#8a5a3c', ['#a06b4666', '#6a402855'], 'graos') }), 0)
    o.chao(new THREE.CircleGeometry(3.4, 64), o.liso('#ffffff', { map: disco('#f4e2c0', ['#c2410c', '#e11d48', '#2563eb', '#16a34a', '#eab308']), transparent: true }), .02)
    morros(o.cena, 56, 7, '#3a1c52', 2.5)
    const bandeira = textura(64, (x) => { x.fillStyle = '#fff'; x.beginPath(); x.moveTo(4, 0); x.lineTo(60, 0); x.lineTo(60, 62); x.lineTo(32, 42); x.lineTo(4, 62); x.fill() })
    const postes = o.liso('#6b4630'), flags = [], cores = ['#e11d48', '#2563eb', '#16a34a', '#facc15', '#f97316', '#a855f7']
    const pontos = Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * TAU + .31; return [Math.sin(a) * 12.5, Math.cos(a) * 12.5] })
    pontos.forEach(([x, z], i) => {
      o.peca(new THREE.CylinderGeometry(.1, .14, 6, 8), postes, x, 3, z); o.luzEm(x, 6.1, z, 2, '#ffd27a', .9)
      for (const [x2, z2] of [pontos[(i + 1) % 10], [0, 0]]) {
        const n = x2 === 0 && z2 === 0 ? 26 : 16
        for (let k = 1; k < n; k++) { const u = k / n, px = x + (x2 - x) * u, pz = z + (z2 - z) * u; flags.push([px, (x2 === 0 && z2 === 0 ? 5.8 + u * .6 : 5.8) - Math.sin(u * Math.PI) * .9, pz, .42, cores[(k + i) % 6], 0, Math.atan2(x2 - x, z2 - z) + Math.PI / 2, 0]) }
      }
    })
    espalhar(o.cena, new THREE.PlaneGeometry(1, 1).translate(0, -.5, 0), bandeira, flags)
    const fogueira = new THREE.Group(); fogueira.position.set(0, 0, 15); o.cena.add(fogueira)
    for (let i = 0; i < 8; i++) { const t = o.peca(new THREE.CylinderGeometry(.13, .13, 2.2, 8), postes, 0, .7, 0, fogueira); t.rotation.set(Math.cos(i * .8) * .55, 0, Math.sin(i * .8) * .55) }
    const chamas = ['#ff5a1f', '#ff9d1f', '#ffe066'].map((c, i) => o.luzEm(0, 1.1 + i * .45, 15, 3 - i * .7, c, .95))
    o.moveis.push((t) => chamas.forEach((c, i) => { c.scale.set((3 - i * .7) * (1 + Math.sin(t * 9 + i * 2) * .08), (3.4 - i * .7) * (1 + Math.sin(t * 7 + i) * .13), 1) }))
    o.volta(34, 16, 24, (x, z, v, i) => { o.peca(new THREE.BoxGeometry(2.2, 1.6, 1.6), o.liso(cores[i % 6]), x, .8, z).rotation.y = v; o.peca(new THREE.ConeGeometry(1.8, 1.1, 4), o.liso('#f7ead2'), x, 2.15, z).rotation.y = v + Math.PI / 4 })
    o.cavaletes('#7a4a26')
  } },
  deserto: { ceu: ['#ffc98a', '#f09a7a', '#3b5aa8'], astro: '#ffe3a0', dir: [-.6, .2, -.77], nuvens: .2, halo: .4, neblina: ['#eeb58a', 26, 80], luzes: ['#ffe2c0', '#8a5a2a', 1.6, '#ffc078', 2.2], montar(o) {
    o.chao(new THREE.CircleGeometry(60, 64), o.liso('#ffffff', { map: solo('#d69d55', ['#e9bb7766', '#b97f3a55', '#f2cd8f44'], 'graos', 10) }), 0)
    o.chao(new THREE.CircleGeometry(4, 64), o.liso('#ffffff', { map: disco('#e8d0a0', ['#8a4a24', '#b4552f', '#2f7d86'], 'estrela'), transparent: true }), .02)
    morros(o.cena, 62, 7, '#d9956a', 1.2); morros(o.cena, 50, 4, '#c4844a', 4.4)
    const areia = o.liso('#cf9650')
    o.volta(16, 26, 40, (x, z) => { o.peca(new THREE.SphereGeometry(1, 20, 10), areia, x, -.3, z).scale.set(sorte(5, 9), sorte(1.2, 2.6), sorte(4, 7)) })
    const pedra = o.liso('#e9d3a8')
    o.volta(14, 12.8, 15, (x, z, v, i) => {
      const alto = i % 3 === 2 ? sorte(1.4, 2.6) : 4.6
      o.peca(new THREE.BoxGeometry(1.2, .3, 1.2), pedra, x, .15, z)
      o.peca(new THREE.CylinderGeometry(.34, .42, alto, 14), pedra, x, alto / 2 + .3, z)
      if (alto > 4) { o.peca(new THREE.CylinderGeometry(.55, .36, .3, 14), pedra, x, 5.05, z); o.peca(new THREE.BoxGeometry(1.2, .25, 1.2), pedra, x, 5.32, z) }
      o.sombraEm(x, z, 2.2)
    })
    const cacto = o.liso('#3f7a4a')
    o.volta(16, 17, 24, (x, z) => {
      const e = sorte(.8, 1.4), g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(e); g.rotation.y = sorte(0, TAU); o.cena.add(g)
      o.peca(new THREE.CapsuleGeometry(.3, 2, 4, 10), cacto, 0, 1.3, 0, g)
      for (const l of [-1, 1]) { o.peca(new THREE.CapsuleGeometry(.17, .5, 4, 8), cacto, l * .45, 1.2 + l * .2, 0, g).rotation.z = Math.PI / 2; o.peca(new THREE.CapsuleGeometry(.17, .7, 4, 8), cacto, l * .7, 1.65 + l * .2, 0, g) }
      o.sombraEm(x, z, 2)
    })
    o.tufos(350, 7, 26, touceira(), ['#e8d08a', '#c9b46a', '#d8a860'], .2, .5)
    o.cavaletes('#7a4a26')
  } },
  floresta: { ceu: ['#b9d8a0', '#6fae8a', '#1f5a5a'], astro: '#f4ffd0', dir: [-.4, .55, -.73], nuvens: .3, halo: .35, neblina: ['#4f7f5a', 14, 55], luzes: ['#e0ffd0', '#14321c', 1.8, '#f4ffb0', 1.5], montar(o) {
    o.chao(new THREE.CircleGeometry(60, 64), o.liso('#ffffff', { map: solo('#2f5a2c', ['#48803a55', '#1d3f1e66', '#6b4a2a44'], 'graos', 14) }), 0)
    o.chao(new THREE.RingGeometry(4, 6.4, 96), o.liso('#ffffff', { map: solo('#8a6a45', ['#a2805566', '#6a4e3055'], 'graos', 5) }), .012)
    const casca = o.liso('#4f3520'), copas = []
    o.volta(34, 12.5, 24, (x, z) => {
      const alto = sorte(6, 9)
      o.peca(new THREE.CylinderGeometry(.2, .45, alto, 9), casca, x, alto / 2, z)
      o.nuvemDeFolhas(copas, x, alto, z, sorte(2.4, 3.4), 1.6, 110, 1, ['#2f6b34', '#3f8240', '#56964a', '#27572f', '#7fb655'])
      o.sombraEm(x, z, 4)
    })
    o.volta(70, 24, 34, (x, z) => o.nuvemDeFolhas(copas, x, sorte(1, 4), z, 2.4, 2.4, 34, 1.9, ['#1f4a28', '#2f6b34', '#3f8240']))
    espalhar(o.cena, new THREE.PlaneGeometry(1, 1), folhas(), copas)
    o.tufos(1300, 6.8, 24, touceira(), ['#9fd070', '#6fae46', '#c4e88a'], .35, 1)
    o.tufos(160, 7, 18, florzinhas(), ['#ffffff'], .25, .5)
    const chapeu = o.liso('#d9443a'), haste = o.liso('#f2e8d0')
    o.volta(30, 7.2, 12, (x, z) => { if (!o.longe(x, z, 2)) return; const e = sorte(.6, 1.2); o.peca(new THREE.CylinderGeometry(.05 * e, .07 * e, .3 * e, 8), haste, x, .15 * e, z); o.peca(new THREE.SphereGeometry(.2 * e, 14, 8, 0, TAU, 0, Math.PI / 2), chapeu, x, .28 * e, z) })
    const vagalumes = []
    o.volta(46, 6, 18, (x, z) => vagalumes.push({ s: o.luzEm(x, sorte(.6, 3.5), z, .28, '#e8ff7a', 1), x, z, f: sorte(0, TAU) }))
    o.moveis.push((t) => vagalumes.forEach(({ s, x, z, f }) => { s.position.x = x + Math.sin(t * .6 + f) * .5; s.position.z = z + Math.cos(t * .5 + f) * .5; s.material.opacity = .35 + .65 * Math.abs(Math.sin(t * 1.3 + f)) }))
    o.cavaletes('#5b3a24')
  } },
  chuva: { ceu: ['#8796ab', '#5c6a82', '#2b3448'], astro: '#000000', dir: [0, 1, 0], nuvens: 1, corNuvem: '#a3afc2', neblina: ['#69778f', 16, 60], luzes: ['#c8d6f0', '#2a3142', 2, '#b8c8ff', .8], montar(o) {
    o.chao(new THREE.CircleGeometry(60, 64), o.liso('#ffffff', { map: solo('#56627a', ['#6f7d9855', '#3b455a66', '#8a9ab844'], 'lajes', 24) }), 0)
    const poca = new THREE.MeshBasicMaterial({ color: '#a9bcda', transparent: true, opacity: .32, depthWrite: false })
    const circulos = []
    o.volta(16, 3, 14, (x, z) => { const m = o.peca(new THREE.CircleGeometry(sorte(.5, 1.3), 24), poca, x, .02, z); m.rotation.x = -Math.PI / 2; m.scale.y = .65
      const onda = o.peca(new THREE.RingGeometry(.9, 1, 24), new THREE.MeshBasicMaterial({ color: '#e0ecff', transparent: true, depthWrite: false }), x, .03, z); onda.rotation.x = -Math.PI / 2; circulos.push([onda, sorte(0, 1)]) })
    o.moveis.push((t) => circulos.forEach(([m, f]) => { const k = (t * .9 + f) % 1; m.scale.setScalar(.1 + k * .8); m.material.opacity = (1 - k) * .6 }))
    const janela = textura(128, (x) => { x.fillStyle = '#ffffff'; x.fillRect(0, 0, 128, 128); for (let l = 0; l < 3; l++) for (let c = 0; c < 3; c++) { x.fillStyle = sorte() > .45 ? '#ffd980' : '#2b3448'; x.fillRect(12 + c * 38, 12 + l * 38, 26, 28) } })
    o.volta(30, 19, 23, (x, z, v, i) => {
      const alto = sorte(3.5, 6.5), cor = ['#b8735a', '#c9a36a', '#6f8f9e', '#9a6f8f', '#7f9a72'][i % 5]
      o.peca(new THREE.BoxGeometry(3.4, alto, 2), o.liso(cor, { map: janela }), x, alto / 2, z).rotation.y = v
      o.peca(new THREE.ConeGeometry(2.6, 1.4, 4), o.liso('#6a3b32'), x, alto + .7, z).rotation.y = v + Math.PI / 4
    })
    const ferro = o.liso('#1f2633')
    o.volta(10, 11.8, 11.8, (x, z) => { if (!o.longe(x, z, 2)) return; o.peca(new THREE.CylinderGeometry(.07, .11, 3.8, 8), ferro, x, 1.9, z); o.peca(new THREE.SphereGeometry(.2, 12, 10), new THREE.MeshBasicMaterial({ color: '#ffe6a8' }), x, 3.95, z); o.luzEm(x, 3.95, z, 2.6, '#ffcf70', .7); o.luzEm(x, .15, z, 2.4, '#ffcf70', .3) })
    ;['#e11d48', '#facc15', '#2563eb', '#16a34a'].forEach((cor, i) => { const a = i * 1.7 + .5, x = Math.sin(a) * 13.5, z = Math.cos(a) * 13.5
      o.peca(new THREE.ConeGeometry(1.1, .5, 10, 1, true), o.liso(cor, { side: THREE.DoubleSide }), x, 2, z); o.peca(new THREE.CylinderGeometry(.04, .04, 1.9, 6), ferro, x, 1.05, z) })
    o.cavaletes('#2b3448')
  } },
  aurora: { ceu: ['#14555a', '#0a2440', '#020617'], astro: '#dfe8ff', dir: [.6, .45, -.66], nuvens: 0, estrelas: 1, aurora: 1, halo: .12, neblina: ['#123a48', 24, 80], luzes: ['#a7f3d0', '#1a2a4a', 1.7, '#c4b5fd', 1.3], montar(o) {
    o.chao(new THREE.CircleGeometry(60, 64), o.liso('#ffffff', { map: solo('#7fa8b8', ['#cfe8f066', '#3f6c8855', '#a7f3d033'], 'graos', 10) }), 0)
    o.chao(new THREE.CircleGeometry(4, 64), o.liso('#ffffff', { map: disco('#123049', ['#a7f3d0', '#c4b5fd', '#7dd3fc'], 'estrela'), transparent: true }), .02)
    morros(o.cena, 62, 12, '#1f4a63', 1.8); morros(o.cena, 52, 6, '#12304a', 4.1)
    o.pinheiros(36, 16, 30, '#163f45', true)
    const cristais = ['#a7f3d0', '#c4b5fd', '#7dd3fc'].map((c) => o.liso(c, { emissive: c, emissiveIntensity: .35, flatShading: true, transparent: true, opacity: .9 }))
    o.volta(18, 11.8, 15, (x, z, v, i) => {
      for (let k = 0; k < 4; k++) { const alto = sorte(.7, k ? 1.6 : 3); const c = o.peca(new THREE.OctahedronGeometry(.35), cristais[i % 3], x + (k ? sorte(-.7, .7) : 0), alto * .3, z + (k ? sorte(-.7, .7) : 0)); c.scale.y = alto; c.rotation.set(sorte(-.25, .25), sorte(0, 3), sorte(-.25, .25)) }
      o.luzEm(x, 1, z, 3, ['#4ade80', '#a78bfa', '#38bdf8'][i % 3], .28)
    })
    o.cavaletes('#cfe0ff')
  } },
  mar: { ceu: ['#ffd9a0', '#f29a6a', '#2f5f9e'], astro: '#fff0b8', dir: [0, .1, -.99], nuvens: .45, corNuvem: '#ffd8c0', halo: .45, neblina: ['#f2b58c', 30, 90], luzes: ['#ffe6c8', '#3a6a80', 1.7, '#ffc078', 2], montar(o) {
    o.chao(new THREE.CircleGeometry(15, 72), o.liso('#ffffff', { map: solo('#e6c48a', ['#f4dcae66', '#c9a26455'], 'graos', 6) }), 0)
    o.chao(new THREE.CircleGeometry(3.2, 64), o.liso('#ffffff', { map: disco('#f4e6c4', ['#0f6f8f', '#1f8fa8', '#e8825a'], 'estrela'), transparent: true }), .02)
    o.agua('#0f5f86', '#bfe8ea', .004, 15, 75)
    const espuma = o.chao(new THREE.RingGeometry(14.7, 15.4, 96), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .7, depthWrite: false }), .03)
    o.moveis.push((t) => { espuma.scale.setScalar(1 + Math.sin(t * .8) * .025); espuma.material.opacity = .5 + Math.sin(t * .8) * .25 })
    const tronco = o.liso('#8a6238'), palma = textura(128, (x) => { x.strokeStyle = '#d8f0b0'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, 64); x.lineTo(126, 64); x.stroke(); x.lineWidth = 4; for (let i = 6; i < 120; i += 8) { const c = 46 * Math.sin((i / 126) * Math.PI) + 8; for (const l of [-1, 1]) { x.strokeStyle = l < 0 ? '#c8e89a' : '#a8d080'; x.beginPath(); x.moveTo(i, 64); x.lineTo(i + 18, 64 + l * c); x.stroke() } } })
    const folhasPalma = []
    o.volta(11, 11.6, 13.8, (x, z) => {
      if (!o.longe(x, z, 2.4)) return
      let px = x, pz = z; const inc = sorte(-.12, .12), alto = sorte(4.2, 5.6)
      for (let k = 0; k < 6; k++) { o.peca(new THREE.CylinderGeometry(.14, .2, alto / 6 + .05, 8), tronco, px, (k + .5) * (alto / 6), pz).rotation.z = -inc * k * .4; px += inc * k * .17 }
      for (let f = 0; f < 9; f++) { const g = (f / 9) * TAU; folhasPalma.push([px + Math.cos(g) * 1.1, alto - .15, pz - Math.sin(g) * 1.1, 2.4, escolher(['#3f8a3a', '#56a04a', '#2f7030']), -Math.PI / 2 + .25 * Math.sin(g), .28 * Math.cos(g), g]) }
      o.sombraEm(x, z, 2.6)
    })
    espalhar(o.cena, new THREE.PlaneGeometry(1, 1), palma, folhasPalma)
    const casco = o.liso('#7a3f28'), vela = o.liso('#fff7e8', { side: THREE.DoubleSide })
    ;[[-14, -26, 1.2], [18, -30, 1], [27, 8, .9]].forEach(([x, z, e], i) => {
      const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(e); g.rotation.y = i * 1.3 + .4; o.cena.add(g)
      o.peca(new THREE.CylinderGeometry(.9, .5, .8, 4), casco, 0, .3, 0, g).scale.set(2, 1, .7)
      o.peca(new THREE.CylinderGeometry(.07, .07, 3.6, 6), casco, 0, 2.3, 0, g)
      o.peca(new THREE.ConeGeometry(1.2, 3, 3), vela, .65, 2.5, 0, g).scale.z = .08
      o.moveis.push((t) => { g.position.y = Math.sin(t * .9 + i) * .12; g.rotation.z = Math.sin(t * .7 + i * 2) * .05 })
    })
    o.peca(new THREE.DodecahedronGeometry(5), o.liso('#6a5a50', { flatShading: true }), -34, -.5, -18).scale.y = .5
    for (let k = 0; k < 6; k++) o.peca(new THREE.CylinderGeometry(1.05 - k * .08, 1.13 - k * .08, 1.2, 16), o.liso(k % 2 ? '#d93a3a' : '#f7f2e8'), -34, 2.2 + k * 1.2, -18)
    const farol = o.luzEm(-34, 9.6, -18, 4, '#fff0a8', .9)
    o.moveis.push((t) => { farol.material.opacity = .35 + .65 * Math.max(0, Math.sin(t * 1.6)) })
    const concha = o.liso('#f4b8a0', { flatShading: true })
    o.volta(60, 6.8, 13.5, (x, z) => { const c = o.peca(new THREE.ConeGeometry(.11, .14, 7), concha, x, .04, z); c.rotation.set(sorte(-1, 1), sorte(0, 6), sorte(-1, 1)) })
    o.cavaletes('#7a4a26')
  } },
}

export function montarCenario(nome, cena, quadros) {
  semear(11)
  const tema = TEMAS[nome] || TEMAS.estrelas, [baixo, meio, alto] = tema.ceu
  const u = { t: { value: 0 }, nuvens: { value: tema.nuvens }, estrelas: { value: tema.estrelas || 0 }, aurora: { value: tema.aurora || 0 }, halo: { value: tema.halo || 0 },
    baixo: { value: rgb(baixo) }, meio: { value: rgb(meio) }, alto: { value: rgb(alto) }, astro: { value: rgb(tema.astro) }, corNuvem: { value: rgb(tema.corNuvem || '#fff6f2') }, dir: { value: new THREE.Vector3(...tema.dir).normalize() } }
  // as cores do céu são escritas já no formato da tela
  for (const k of ['baixo', 'meio', 'alto', 'astro', 'corNuvem']) u[k].value.convertLinearToSRGB()
  cena.add(new THREE.Mesh(new THREE.SphereGeometry(80, 32, 20), new THREE.ShaderMaterial({ vertexShader: CEU_V, fragmentShader: CEU_F, uniforms: u, side: THREE.BackSide, depthWrite: false })))
  const [cor, perto, longe] = tema.neblina
  cena.fog = new THREE.Fog(cor, perto, longe)
  const [ceuLuz, chaoLuz, forca, solCor, solForca] = tema.luzes
  cena.add(new THREE.HemisphereLight(ceuLuz, chaoLuz, forca))
  const sol = new THREE.DirectionalLight(solCor, solForca); sol.position.set(-6, 8, -4); cena.add(sol)
  const o = oficina(cena, quadros)
  tema.montar(o)
  return { petala: nome === 'festa' ? petala() : brilho(), mexer: (t) => { u.t.value = t; o.moveis.forEach((f) => f(t)) } }
}
