// Cenário "jardim": desenhado no próprio aparelho (sem imagens baixadas), leve para computadores e celulares da escola.
import * as THREE from 'three'

let semente = 7
export const semear = (n) => { semente = n }
export const sorte = (a = 0, b = 1) => { semente = (semente * 16807) % 2147483647; return a + (semente / 2147483647) * (b - a) }
export const escolher = (l) => l[Math.floor(sorte(0, l.length - 1e-6))]

export function textura(tam, pintar, repetir) {
  const c = document.createElement('canvas'); c.width = c.height = tam
  pintar(c.getContext('2d'), tam)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  if (repetir) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repetir, repetir) }
  return t
}
export const bola = (x, px, py, rx, ry, cor, giro = 0) => { x.fillStyle = cor; x.beginPath(); x.ellipse(px, py, rx, ry, giro, 0, Math.PI * 2); x.fill() }

const grama = () => textura(512, (x, n) => {
  x.fillStyle = '#4f8f3a'; x.fillRect(0, 0, n, n)
  for (let i = 0; i < 260; i++) bola(x, sorte(0, n), sorte(0, n), sorte(14, 44), sorte(10, 30), escolher(['#5a9c3f22', '#3d7a3033', '#78ad4522', '#2f6a2c2a']))
  x.lineCap = 'round'
  for (let i = 0; i < 5200; i++) {
    const px = sorte(0, n), py = sorte(0, n)
    x.strokeStyle = escolher(['#6fae46', '#3f7f2f', '#8cc152', '#35702b', '#5d9b3c']); x.lineWidth = sorte(1, 2.2)
    x.beginPath(); x.moveTo(px, py); x.lineTo(px + sorte(-3, 3), py - sorte(3, 9)); x.stroke()
  }
}, 16)
const pedras = () => textura(512, (x, n) => {
  x.fillStyle = '#8d7b68'; x.fillRect(0, 0, n, n)
  for (let l = 0; l < 8; l++) for (let c = 0; c < 9; c++) {
    const px = c * 64 + (l % 2) * 32 + sorte(-5, 5), py = l * 64 + 32 + sorte(-5, 5), cor = escolher(['#d8cbb6', '#cbbba3', '#e3d8c6', '#c2b199'])
    for (const desloca of [0, -n]) { bola(x, px + desloca + 2, py + 3, 29, 28, '#6f604f'); bola(x, px + desloca, py, 28, 27, cor); bola(x, px + desloca - 6, py - 7, 14, 11, '#ffffff33') }
  }
})
const mosaico = () => textura(512, (x, n) => {
  const m = n / 2
  bola(x, m, m, m, m, '#e8dcc4')
  for (const [r, cor, q] of [[240, '#8a5a3c', 48], [205, '#c2556f', 36], [165, '#e0a03a', 28], [120, '#3f7f6e', 20], [75, '#c2556f', 14]]) {
    for (let i = 0; i < q; i++) { const a = (i / q) * Math.PI * 2; bola(x, m + Math.cos(a) * (r - 14), m + Math.sin(a) * (r - 14), 22, 9, cor, a) }
    x.strokeStyle = '#7a684f'; x.lineWidth = 3; x.beginPath(); x.arc(m, m, r, 0, Math.PI * 2); x.stroke()
  }
  bola(x, m, m, 34, 34, '#e0a03a')
})
const flores = () => textura(128, (x) => { // cacho de flores de ipê, em tons claros (a cor vem de cada árvore)
  for (let i = 0; i < 26; i++) {
    const a = sorte(0, 6.3), r = Math.sqrt(sorte()) * 46, px = 64 + Math.cos(a) * r, py = 64 + Math.sin(a) * r, claro = escolher(['#ffffff', '#ececec', '#d6d6d6', '#bdbdbd'])
    for (let p = 0; p < 5; p++) { const g = (p / 5) * 6.28 + a; bola(x, px + Math.cos(g) * 7, py + Math.sin(g) * 7, 8, 5.5, claro, g) }
    bola(x, px, py, 3, 3, '#f3d37a')
  }
})
export const folhas = () => textura(128, (x) => {
  for (let i = 0; i < 70; i++) { const a = sorte(0, 6.3), r = Math.sqrt(sorte()) * 52; bola(x, 64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 12, 6, escolher(['#ffffff', '#d9d9d9', '#b5b5b5']), sorte(0, 3)) }
})
export const touceira = () => textura(128, (x) => {
  for (let i = 0; i < 34; i++) {
    const px = sorte(34, 94), ponta = px + sorte(-34, 34), alto = sorte(10, 70)
    x.fillStyle = escolher(['#5c9e3b', '#76b648', '#447f30', '#94c95c'])
    x.beginPath(); x.moveTo(px - 4, 128); x.quadraticCurveTo(px, alto + 30, ponta, alto); x.quadraticCurveTo(px + 6, alto + 40, px + 4, 128); x.fill()
  }
})
export const florzinhas = () => textura(128, (x) => {
  for (let i = 0; i < 9; i++) {
    const px = sorte(20, 108), py = sorte(30, 90), cor = escolher(['#ffffff', '#ffd84d', '#ff7aa8', '#b98cff', '#ff9d4d'])
    x.strokeStyle = '#3f7f2f'; x.lineWidth = 3; x.beginPath(); x.moveTo(64, 128); x.quadraticCurveTo(px, 110, px, py); x.stroke()
    for (let p = 0; p < 6; p++) { const g = (p / 6) * 6.28; bola(x, px + Math.cos(g) * 7, py + Math.sin(g) * 7, 7, 4, cor, g) }
    bola(x, px, py, 4, 4, '#f5a623')
  }
})
export const petala = () => textura(64, (x) => { bola(x, 32, 32, 26, 15, '#ffffff', .6); bola(x, 26, 28, 10, 6, '#ffffffaa', .6) })
export const sombra = () => textura(128, (x) => {
  const g = x.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, 'rgba(10,30,5,.55)'); g.addColorStop(1, 'rgba(10,30,5,0)')
  x.fillStyle = g; x.fillRect(0, 0, 128, 128)
})

const CEU_V = 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }'
const CEU_F = `varying vec3 d; uniform float t;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float r(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1,0)), f.x), mix(h(i + vec2(0,1)), h(i + 1.0), f.x), f.y); }
float nuvem(vec2 p){ return r(p) * .55 + r(p * 2.1) * .28 + r(p * 4.3) * .17; }
void main(){ vec3 n = normalize(d); float y = max(n.y, 0.0);
vec3 c = mix(vec3(1.0, .87, .72), vec3(.66, .82, .97), smoothstep(0.0, .18, y)); c = mix(c, vec3(.22, .48, .85), smoothstep(.15, .75, y));
float s = max(dot(n, normalize(vec3(-.55, .3, -.75))), 0.0); c += vec3(1.0, .82, .5) * (pow(s, 600.0) * 1.2 + pow(s, 12.0) * .28);
float m = smoothstep(.48, .8, nuvem(n.xz / (n.y + .22) * 1.7 + vec2(t * .006, 0.0))) * smoothstep(.02, .16, y);
gl_FragColor = vec4(mix(c, vec3(1.0, .97, .95), m * .85), 1.0); }`

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color()
// Muitas cópias de uma figura recortada, desenhadas de uma só vez
export function espalhar(cena, geo, mapa, lista, extra) {
  const m = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ map: mapa, alphaTest: .45, side: THREE.DoubleSide, ...extra }), lista.length)
  lista.forEach(([x, y, z, tam, cor, rx = 0, ry = 0, rz = 0], i) => {
    m.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(tam, tam, tam)))
    m.setColorAt(i, C.set(cor))
  })
  cena.add(m); return m
}
export const cruzado = () => { // duas folhas em cruz: vê-se volume de qualquer lado
  const g = new THREE.PlaneGeometry(1, 1), h = g.clone().rotateY(Math.PI / 2), geo = new THREE.BufferGeometry()
  const juntar = (n) => new THREE.Float32BufferAttribute([...g.attributes[n].array, ...h.attributes[n].array], g.attributes[n].itemSize)
  for (const n of ['position', 'uv', 'normal']) geo.setAttribute(n, juntar(n))
  geo.setIndex([...g.index.array, ...[...h.index.array].map((i) => i + 4)])
  return geo.translate(0, .5, 0)
}

export function morros(cena, raio, alto, cor, fase) {
  const n = 180, pos = [], ind = []
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2, y = alto * (.55 + .25 * Math.sin(a * 5 + fase) + .14 * Math.sin(a * 11 + fase * 2) + .06 * Math.sin(a * 23))
    pos.push(Math.sin(a) * raio, -1, Math.cos(a) * raio, Math.sin(a) * raio, y, Math.cos(a) * raio)
    if (i < n) ind.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ind)
  cena.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: cor, side: THREE.DoubleSide, fog: false })))
}

export function montarJardim(cena, quadros) {
  semente = 7
  const ceu = new THREE.Mesh(new THREE.SphereGeometry(80, 32, 20), new THREE.ShaderMaterial({ vertexShader: CEU_V, fragmentShader: CEU_F, uniforms: { t: { value: 0 } }, side: THREE.BackSide, depthWrite: false }))
  cena.add(ceu)
  cena.fog = new THREE.Fog('#d9dfe6', 24, 75)
  cena.add(new THREE.HemisphereLight('#dcebff', '#4a6b2a', 1.7))
  const sol = new THREE.DirectionalLight('#ffd9a8', 2); sol.position.set(-6, 8, -4); cena.add(sol)
  morros(cena, 62, 11, '#9db4cc', 1); morros(cena, 52, 6.5, '#6f9a86', 3.7)

  const chao = (geo, material, y) => { const m = new THREE.Mesh(geo, material); m.rotation.x = -Math.PI / 2; m.position.y = y; cena.add(m); return m }
  const liso = (mapa, extra) => new THREE.MeshLambertMaterial({ map: mapa, ...extra })
  chao(new THREE.CircleGeometry(60, 64), liso(grama()), 0)
  const calcada = pedras(); calcada.wrapS = calcada.wrapT = THREE.RepeatWrapping
  const anel = new THREE.RingGeometry(4.2, 6.6, 96, 2), uv = anel.attributes.uv, p = anel.attributes.position
  for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 2.4, p.getY(i) / 2.4)
  chao(anel, liso(calcada), .012)
  chao(new THREE.CircleGeometry(2.8, 64), liso(mosaico(), { transparent: true }), .02)
  for (const r of [4.2, 6.6]) chao(new THREE.RingGeometry(r - .09, r + .09, 96), new THREE.MeshLambertMaterial({ color: '#7d6650' }), .025)

  const mapaSombra = sombra()
  const sombraEm = (x, z, tam) => { const m = chao(new THREE.PlaneGeometry(tam, tam), new THREE.MeshBasicMaterial({ map: mapaSombra, transparent: true, depthWrite: false }), .035); m.position.x = x; m.position.z = z }
  // cavaletes de madeira sob os quadros
  const madeira = new THREE.MeshLambertMaterial({ color: '#7a4a26' })
  for (const q of quadros) {
    sombraEm(q.x, q.z, 3.4)
    for (const lado of [-1, 1]) {
      const perna = new THREE.Mesh(new THREE.CylinderGeometry(.06, .09, 2.3, 8), madeira)
      perna.position.set(q.x * 1.025 + Math.cos(q.a) * lado * .85, 1.05, q.z * 1.025 + Math.sin(q.a) * lado * .85); perna.rotation.set(0, -q.a, lado * .1); cena.add(perna)
    }
  }

  // ipês floridos ao redor e mata verde ao fundo
  const casca = new THREE.MeshLambertMaterial({ color: '#6b4630' })
  const galho = (de, ate, g1, g2) => {
    const d = ate.clone().sub(de), m = new THREE.Mesh(new THREE.CylinderGeometry(g2, g1, d.length(), 7), casca)
    m.position.copy(de).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); cena.add(m)
  }
  const copas = [], mata = [], caidas = []
  const tons = [['#ff8fc4', '#f26fb0', '#ffb3d6'], ['#ffd23f', '#ffbe1f', '#ffe680'], ['#ff8fc4', '#ff77b4', '#ffc4e0'], ['#c99bff', '#ad7cf0', '#dfc2ff'], ['#ffffff', '#ffe9f2', '#f3f0ff']]
  for (let i = 0; i < 17; i++) {
    const a = (i / 17) * Math.PI * 2 + sorte(-.1, .1), r = sorte(13.5, 20), x = Math.sin(a) * r, z = Math.cos(a) * r
    const alto = sorte(2.6, 3.6), cor = tons[i % tons.length], larg = sorte(2, 2.9)
    const base = new THREE.Vector3(x, 0, z), topo = new THREE.Vector3(x + sorte(-.3, .3), alto, z + sorte(-.3, .3))
    galho(base, topo, .32, .17)
    for (let g = 0; g < 4; g++) { const v = sorte(0, 6.3); galho(base.clone().lerp(topo, sorte(.65, 1)), topo.clone().add(new THREE.Vector3(Math.cos(v) * larg * .65, sorte(.6, 1.8), Math.sin(v) * larg * .65)), .13, .04) }
    for (let f = 0; f < 230; f++) {
      const u = sorte(-1, 1), v = sorte(0, 6.3), k = Math.cbrt(sorte()), s = Math.sqrt(1 - u * u)
      const py = alto + 1.3 + u * k * 1.7
      C.set(escolher(cor)).multiplyScalar(.68 + .36 * ((u * k + 1) / 2) + sorte(-.05, .05))
      copas.push([x + Math.cos(v) * s * k * larg, py, z + Math.sin(v) * s * k * larg, sorte(.55, .95), C.getHex(), sorte(-.6, .6), sorte(0, 6.3), sorte(0, 6.3)])
    }
    sombraEm(x, z, larg * 3)
    for (let f = 0; f < 45; f++) { const v = sorte(0, 6.3), k = Math.sqrt(sorte()) * larg * 1.3; caidas.push([x + Math.cos(v) * k, .045 + f * .0001, z + Math.sin(v) * k, sorte(.1, .2), escolher(cor), -Math.PI / 2, 0, sorte(0, 6.3)]) }
  }
  for (let i = 0; i < 70; i++) {
    const a = (i / 70) * Math.PI * 2 + sorte(-.05, .05), r = sorte(25, 36)
    for (let f = 0; f < 34; f++) mata.push([Math.sin(a) * r + sorte(-1.8, 1.8), sorte(.4, 4.6), Math.cos(a) * r + sorte(-1.8, 1.8), sorte(1.4, 2.4), escolher(['#2f6b34', '#3f8240', '#56964a', '#27572f', '#6ea652']), 0, sorte(0, 6.3), sorte(0, 6.3)])
  }
  espalhar(cena, new THREE.PlaneGeometry(1, 1), flores(), copas)
  espalhar(cena, new THREE.PlaneGeometry(1, 1), folhas(), mata)
  const gota = petala()
  espalhar(cena, new THREE.PlaneGeometry(1, 1), gota, caidas)

  const capim = [], canteiros = []
  const livre = (a, b) => { const v = sorte(0, 6.3), r = sorte(a, b); return [Math.sin(v) * r, Math.cos(v) * r] }
  for (let i = 0; i < 1500; i++) { const [x, z] = i < 250 ? livre(2.9, 4) : livre(6.8, 24); capim.push([x, 0, z, sorte(.25, i < 250 ? .34 : .6), escolher(['#ffffff', '#d7f0c0', '#bfe0a0']), 0, sorte(0, 3.1)]) }
  for (let i = 0; i < 60; i++) { const [x, z] = livre(7, 18); for (let f = 0; f < 9; f++) canteiros.push([x + sorte(-.8, .8), 0, z + sorte(-.8, .8), sorte(.3, .5), '#ffffff', 0, sorte(0, 3.1)]) }
  espalhar(cena, cruzado(), touceira(), capim)
  espalhar(cena, cruzado(), florzinhas(), canteiros)
  // arbustos floridos entre os cavaletes
  for (const r of [10.8, 12]) for (let i = 0; i < 26; i++) {
    const v = (i / 26) * Math.PI * 2 + r, x = Math.sin(v) * r, z = Math.cos(v) * r
    if (quadros.some((q) => Math.hypot(q.x - x, q.z - z) < 2.6)) continue
    const lista = [], cor = escolher(['#ff6f91', '#ffd23f', '#ffffff', '#b98cff'])
    for (let f = 0; f < 26; f++) lista.push([x + sorte(-.5, .5), sorte(.15, .7), z + sorte(-.5, .5), sorte(.4, .7), f % 4 ? escolher(['#3f8240', '#56964a', '#2f6b34']) : cor, 0, sorte(0, 6.3), sorte(0, 6.3)])
    espalhar(cena, new THREE.PlaneGeometry(1, 1), folhas(), lista)
    sombraEm(x, z, 1.8)
  }
  return { petala: gota, mexer: (t) => { ceu.material.uniforms.t.value = t } }
}
