// Ilustrações originais da DUCAI, desenhadas a partir da aparência de cada monumento. São vetores: nítidos em qualquer tela.
const L = '#3d2a1c' // traço
const svg = (w, h, corpo) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w * 3}" height="${h * 3}" viewBox="0 0 ${w} ${h}" stroke="${L}" stroke-width="1" stroke-linejoin="round" stroke-linecap="round">
<defs><linearGradient id="p" x1="0" x2="1"><stop offset="0" stop-color="#fffdf5"/><stop offset=".65" stop-color="#f4ecd9"/><stop offset="1" stop-color="#d8cbb0"/></linearGradient>
<linearGradient id="t" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#c8643c"/><stop offset="1" stop-color="#94401f"/></linearGradient>
<linearGradient id="az" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#4d86ad"/><stop offset="1" stop-color="#1f4664"/></linearGradient>
<linearGradient id="pd" x1="0" x2="1"><stop offset="0" stop-color="#b48a66"/><stop offset="1" stop-color="#74503a"/></linearGradient>
<linearGradient id="am" x1="0" x2="1"><stop offset="0" stop-color="#f7dc92"/><stop offset="1" stop-color="#d5ab55"/></linearGradient></defs>${corpo}</svg>`
const rep = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('')
const chao = (x, y, rx) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${rx / 11}" fill="#3d2a1c" opacity=".25" stroke="none"/>`
// janela com moldura, verga em arco e caixilho
const jan = (x, y, w, h, arco = true) => (arco
  ? `<path d="M${x} ${y + h}V${y + w / 2}a${w / 2} ${w / 2} 0 0 1 ${w} 0V${y + h}z" fill="url(#az)" stroke="#6a4a30" stroke-width="1.3"/>`
  : `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#az)" stroke="#6a4a30" stroke-width="1.1"/>`)
  + `<path d="M${x + w / 2} ${y + 1}V${y + h}M${x} ${y + h * .58}h${w}" stroke="#e9f2f6" stroke-width=".55" fill="none"/><path d="M${x - 1.2} ${y + h + .8}h${w + 2.4}" stroke-width="1.6"/>`
// telhado com fileiras de telhas
const telha = (d, x, y, w, h) => `<path d="${d}" fill="url(#t)"/>` + rep(Math.floor(w / 4), (i) => `<path d="M${x + 2 + i * 4} ${y}v${h}" stroke="#7c3519" stroke-width=".5" fill="none"/>`)
const palmeira = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0C3 -14 2 -28 -2 -40" fill="none" stroke="#7a5330" stroke-width="3.4"/>${rep(7, (i) => { const a = -170 + i * 27; const c = Math.cos(a * Math.PI / 180), d = Math.sin(a * Math.PI / 180); return `<path d="M-2 -40q${c * 11 - d * 3} ${d * 11 - 8} ${c * 22} ${d * 16 - 2}q${-c * 12} ${-d * 6 - 1} ${-c * 22} ${-d * 16 + 2}z" fill="${i % 2 ? '#4f7a3a' : '#678f45'}" stroke-width=".6"/>` })}</g>`
const mato = (x, y, r, cor = '#557a3c') => `<path d="M${x - r} ${y}q${-r * .2} ${-r * .8} ${r * .6} ${-r * .7}q${r * .3} ${-r * .7} ${r * .9} ${-r * .1}q${r * .8} ${-r * .1} ${r * .5} ${r * .8}z" fill="${cor}" stroke-width=".7"/>`
const cruz = (x, y, h) => `<path d="M${x} ${y}v${-h}M${x - h * .3} ${y - h * .65}h${h * .6}" stroke-width="1.6" fill="none"/>`

// Antiga Matriz: frontão curvo com volutas, portas e janelas azuis, torre com cúpula branca e cruzeiro à frente
const igreja = svg(150, 130, chao(75, 122, 66)
  + palmeira(12, 120, 1.1)
  + telha('M22 62L40 50H96L106 62z', 24, 52, 78, 10)
  + '<rect x="28" y="60" width="72" height="60" fill="url(#p)"/>'
  + '<path d="M28 60h72M28 90h72" stroke-width="1.8" fill="none"/>'
  + '<path d="M28 60c10 0 12-4 12-9c-5 0-5-7 1-6c2-9 10-8 10-15c0-7 8-9 13-13c5 4 13 6 13 13c0 7 8 6 10 15c6-1 6 6 1 6c0 5 2 9 12 9z" fill="url(#p)" stroke-width="1.3"/>'
  + '<circle cx="64" cy="39" r="5" fill="url(#az)"/><path d="M40 51q8 2 9 9M88 51q-8 2-9 9M51 30q13 6 26 0" fill="none"/>' + cruz(64, 17, 11)
  + jan(35, 68, 10, 17) + jan(59, 68, 10, 17) + jan(83, 68, 10, 17)
  + jan(34, 97, 12, 23) + jan(55, 93, 18, 27) + jan(82, 97, 12, 23)
  + '<rect x="100" y="42" width="28" height="78" fill="url(#p)"/><path d="M100 60h28M100 90h28M98 42h32M98 37h32v5h-32z" fill="#e8dcc2"/>'
  + jan(108, 47, 12, 12) + jan(109, 68, 10, 14) + jan(109, 100, 10, 20)
  + '<path d="M101 37c0-13 7-20 13-22c6 2 13 9 13 22z" fill="url(#p)" stroke-width="1.2"/><path d="M114 15v22M107 19q-4 8-3 18M121 19q4 8 3 18" fill="none" stroke-width=".6"/><circle cx="114" cy="13" r="2.4" fill="#e8dcc2"/>' + cruz(114, 11, 8)
  + '<path d="M128 120h14v-22h-14z" fill="url(#p)"/>'
  + '<path d="M46 126h20v-4h-20zM49 122h14v-4h-14z" fill="#b9ab94"/>' + cruz(56, 118, 22)
  + mato(22, 122, 9) + mato(136, 122, 10, '#6b8c45'))

// Ruínas: torre quadrada de pedra com vãos e a parede quebrada com arco, com mato crescendo no alto
const pedras = (x, y, w, h, n) => rep(n, (i) => { const px = x + ((i * 37) % (w - 8)), py = y + ((i * 23) % (h - 5)); return `<path d="M${px} ${py + 2}q3 -3 6 0q1 3 -3 3q-4 0 -3 -3z" fill="${['#a9775a', '#8a5f45', '#bf9a7a'][i % 3]}" stroke="#5e3f2e" stroke-width=".5"/>` })
const ruinas = svg(150, 130, chao(75, 122, 68)
  + '<path d="M70 120V66l7-5 4 6 6-12 9 4 5-8 8 9 7-3 6 11 8 3 4 10v39z" fill="url(#pd)"/>' + pedras(73, 70, 58, 48, 34)
  + '<path d="M92 120V96a11 12 0 0 1 22 0v24z" fill="#3a2a1f"/><path d="M89 96a14 15 0 0 1 28 0" fill="none" stroke="#d2b696" stroke-width="2.4"/>'
  + '<path d="M26 120L29 26l6-3v6h7v-7h9v6h8v-6h8l5 8 2 90z" fill="url(#pd)"/>' + pedras(30, 32, 38, 86, 46)
  + '<path d="M27 58h47M28 88h46" stroke="#d2b696" stroke-width="2.2" fill="none"/>'
  + [[46, 38], [46, 68], [46, 99]].map(([x, y]) => `<path d="M${x} ${y + 13}v-9a5 5 0 0 1 10 0v9z" fill="#33241a" stroke="#d2b696" stroke-width="1.6"/>`).join('')
  + mato(38, 24, 8) + mato(62, 24, 7, '#6b8c45') + mato(99, 58, 7) + mato(122, 63, 6, '#6b8c45') + mato(24, 122, 10) + mato(134, 122, 11, '#6b8c45') + mato(76, 122, 7))

// Radium Hotel: três pavimentos brancos, corpo central saliente com o nome, sacada, marquise e telhados de barro
const radium = svg(220, 130, chao(110, 122, 106)
  + telha('M10 44L24 30H78L80 44z', 14, 32, 66, 12) + telha('M140 44L142 30H196L210 44z', 142, 32, 66, 12)
  + '<path d="M14 44H78V118H14z" fill="url(#p)"/><path d="M142 44H206V118H142z" fill="url(#p)"/>'
  + rep(4, (i) => jan(20 + i * 15, 50, 8, 13, false) + jan(148 + i * 15, 50, 8, 13, false) + jan(20 + i * 15, 71, 8, 13, false) + jan(148 + i * 15, 71, 8, 13, false) + jan(20 + i * 15, 95, 8, 18) + jan(148 + i * 15, 95, 8, 18))
  + telha('M70 34L86 14H134L150 34z', 74, 16, 72, 18)
  + '<path d="M76 34H144V118H76z" fill="url(#p)" stroke-width="1.3"/><rect x="82" y="55" width="56" height="10" fill="#fffdf5"/>'
  + '<text x="110" y="62.6" font-family="Georgia,serif" font-size="6" font-weight="700" text-anchor="middle" letter-spacing=".4" fill="#3d2a1c" stroke="none">RADIUM HOTEL</text>'
  + rep(4, (i) => jan(82 + i * 15.5, 39, 9, 12, false)) + rep(3, (i) => jan(86 + i * 19, 68, 10, 13, false))
  + '<path d="M80 83h60v7h-60z" fill="#efe6d0"/>' + rep(14, (i) => `<path d="M${83 + i * 4.2} 84v5" stroke-width=".7"/>`)
  + telha('M8 92L14 88H206L212 92z', 14, 88, 196, 4) + telha('M70 98L80 89H140L150 98z', 74, 90, 72, 8)
  + '<path d="M96 118V101h28v17z" fill="#24486b"/><path d="M103 101v17M110 101v17M117 101v17" stroke="#9fc0d8" stroke-width=".7"/>'
  + jan(81, 101, 8, 15) + jan(131, 101, 8, 15)
  + '<path d="M14 118h192v4H14z" fill="#c9bda4"/>'
  + rep(22, (i) => `<rect x="${17 + i * 8.6}" y="${114 + (i % 2) * 2}" width="2.2" height="2.2" fill="#2f5f86" stroke="none"/>`)
  + mato(10, 122, 10) + mato(206, 122, 11, '#6b8c45'))

// Poço dos Jesuítas: cúpula caiada em forma de sino, com porta em arco e pináculo, sobre a rocha, entre coqueiros
const poco = svg(130, 130, chao(65, 122, 58)
  + palmeira(20, 108, 1.5) + palmeira(108, 104, 1.8) + palmeira(122, 116, 1.1)
  + '<path d="M10 122q4-14 20-16q8-10 34-9q28-2 38 10q16 3 18 15z" fill="#9a8b76"/><path d="M26 112q12 2 20-4M70 116q16-6 30 0M52 120l8-6" fill="none" stroke-width=".7"/>'
  + '<path d="M36 108V84C36 58 46 46 65 42C84 46 94 58 94 84v24c-16 6-42 6-58 0z" fill="url(#p)" stroke-width="1.4"/>'
  + '<path d="M36 84q29 9 58 0M36 89q29 9 58 0" fill="none"/><path d="M52 50Q44 64 45 85M78 50q8 14 7 35M65 43v43" fill="none" stroke="#c4b699" stroke-width=".8"/>'
  + '<path d="M59 43q0-6 6-7q6 1 6 7z" fill="url(#p)"/><circle cx="65" cy="32" r="3.6" fill="url(#p)"/><path d="M65 28v-5"/>'
  + '<path d="M57 112V99a8 9 0 0 1 16 0v13z" fill="#3a2a1f" stroke="#b9ab94" stroke-width="2.4"/>'
  + '<path d="M40 100q4 3 2 7M88 97q-3 5 0 8M78 61l3 5" fill="none" stroke="#a99b80" stroke-width="1.6"/>'
  + mato(18, 122, 9) + mato(112, 122, 10, '#6b8c45'))

// Convento da Penha: conjunto branco no alto do morro de pedra coberto de mata
const penha = svg(150, 140, chao(75, 133, 72)
  + '<path d="M4 132C22 118 30 92 40 70q8-14 20-12h36q12 2 18 18c8 24 18 42 32 56z" fill="#8d8170"/>'
  + '<path d="M48 70l-8 30M100 72l12 36M62 66l-4 20" fill="none" stroke="#5f5546"/>'
  + rep(46, (i) => { const y = 92 + (i * 17) % 40, x = 75 + (((i * 53) % 100) - 50) * ((y - 62) / 62); return mato(x, y, 6 + i % 4, ['#3f6a35', '#557a3c', '#6b8c45'][i % 3]) })
  + telha('M50 46L62 36H104L112 46z', 54, 37, 56, 9)
  + '<path d="M52 46h58v24H52z" fill="url(#p)"/>' + rep(6, (i) => jan(57 + i * 9, 52, 4.5, 8))
  + '<path d="M40 56h14v16H40z" fill="url(#p)"/>' + telha('M38 56l8-7 10 7z', 40, 51, 14, 5) + jan(44, 60, 5, 8)
  + '<path d="M70 24h24v22H70z" fill="url(#p)"/>' + telha('M68 24l14-11 14 11z', 72, 17, 22, 7) + jan(79, 30, 6, 11) + cruz(82, 13, 9)
  + '<path d="M96 16h13v32H96z" fill="url(#p)"/><path d="M95 16q1-9 7.500-11q6.500 2 7.500 11z" fill="url(#p)"/>' + jan(100, 21, 5, 9) + cruz(102.5, 5, 5)
  + '<path d="M52 72q22 5 58 0" fill="none" stroke="#e8dcc2" stroke-width="3"/>' + palmeira(34, 84, .7) + palmeira(122, 100, .8))

// Palácio Anchieta: fachada clara em três pavimentos, frontão central e escadaria
const palacio = svg(180, 126, chao(90, 119, 86)
  + '<path d="M14 36h152v68H14z" fill="url(#am)"/><path d="M12 30h156v7H12z" fill="#fff6de"/>' + rep(30, (i) => `<path d="M${16 + i * 5.1} 31v5" stroke-width=".8"/>`)
  + '<path d="M12 58h156M12 81h156" stroke="#fff6de" stroke-width="2.6"/>'
  + rep(5, (i) => [20 + i * 10.5, 118 + i * 10.5].map((x) => jan(x, 41, 5.5, 13, false) + jan(x, 63, 5.5, 14) + jan(x, 86, 5.5, 14)).join(''))
  + '<path d="M70 24h40v80H70z" fill="url(#am)" stroke-width="1.3"/><path d="M68 24L90 9l22 15z" fill="#fff6de"/><circle cx="90" cy="18.500" r="3" fill="url(#az)"/>'
  + [74, 85.5, 97].map((x) => jan(x, 30, 9, 18) + jan(x, 55, 9, 20) + jan(x, 82, 9, 22)).join('')
  + '<path d="M72 26v78M82.500 26v78M94.500 26v78M108 26v78" stroke="#fff6de" stroke-width="1.6"/>'
  + '<path d="M62 118l14-16h28l14 16z" fill="#f3ede0"/><path d="M73 105h34M70 109h40M66 113h48" fill="none" stroke-width=".7"/>'
  + palmeira(8, 117, .9) + palmeira(172, 117, .9) + mato(30, 119, 8) + mato(150, 119, 8, '#6b8c45'))

// Santuário de Anchieta: igreja branca simples, de portas e janelas azuis, com a antiga residência ao lado
const santuario = svg(170, 112, chao(85, 104, 80)
  + telha('M62 46L66 34H154L162 46z', 66, 35, 92, 11) + '<path d="M66 46h92v54H66z" fill="url(#p)"/>'
  + rep(7, (i) => jan(73 + i * 12, 54, 6, 12, false) + jan(73 + i * 12, 80, 6, 15, false))
  + '<path d="M22 100V40l24-20 24 20v60z" fill="url(#p)" stroke-width="1.3"/><path d="M19 42L46 19l27 23" fill="none" stroke="#a4492a" stroke-width="3.4"/>' + cruz(46, 19, 12)
  + jan(31, 46, 9, 15) + jan(52, 46, 9, 15) + jan(38, 70, 16, 30)
  + '<path d="M8 40h14v60H8z" fill="url(#p)"/><path d="M7 40q1-11 8-13q7 2 8 13z" fill="url(#p)"/>' + jan(11, 46, 8, 12) + cruz(15, 27, 8)
  + palmeira(160, 102, 1) + mato(12, 104, 9) + mato(130, 104, 8, '#6b8c45'))

const navio = svg(90, 80, `<path d="M6 56q39 8 78-2q-6 16-20 18H28q-16-2-22-16z" fill="url(#pd)"/><path d="M10 61q36 6 68-2" fill="none" stroke="#e8c999" stroke-width="1.600"/>`
  + '<path d="M30 56V10M56 55V6" stroke-width="2" fill="none"/>'
  + '<path d="M16 16q16-4 28 0q6 14 0 28q-14-4-28 0q6-14 0-28zM46 12q12-3 22 0q6 17 0 34q-10-4-22 0q6-17 0-34z" fill="url(#p)"/>'
  + '<path d="M56 6l12 3-12 4z" fill="url(#t)"/><path d="M2 74q8-5 16 0t16 0t16 0t16 0t16 0" fill="none" stroke="#f4ecd9" stroke-width="2"/>')

// Natureza: mangue, morro com trilha, praia com ilhas e lagoa junto ao mar
const mar = (y, w) => `<path d="M4 ${y}q${w / 8} -8 ${w / 4} 0t${w / 4} 0t${w / 4} 0t${w / 4} 0v16H4z" fill="url(#az)" opacity=".9"/>`
const mangue = svg(150, 112, chao(75, 104, 70) + mar(84, 142)
  + rep(5, (i) => { const x = 20 + i * 27, y = 62 - (i % 2) * 12; return `<path d="M${x} ${y}v24M${x} ${y + 16}q-9 4-10 18M${x} ${y + 16}q9 4 10 18M${x} ${y + 22}q-3 6-4 14" fill="none" stroke="#6b4a2c" stroke-width="2"/>` + mato(x, y + 6, 17, i % 2 ? '#3f6b35' : '#557a3c') })
  + '<path d="M64 92q5-6 12 0q-5 6-12 0zM62 88l-5-4M78 88l5-4M63 95l-6 3M77 95l6 3" fill="#c8643c"/>')
const morro = svg(150, 112, chao(75, 104, 70)
  + '<path d="M8 96Q40 26 78 30Q120 34 142 96z" fill="#557a3c"/><path d="M36 96Q62 58 96 52Q122 62 142 96z" fill="#678f45"/>'
  + '<path d="M40 92q20-4 16-20t18-24t6-14" fill="none" stroke="#f4ecd9" stroke-width="2.4" stroke-dasharray="3 4"/>'
  + mato(34, 84, 9) + mato(108, 82, 11, '#3f6b35') + mato(70, 44, 8, '#3f6b35') + palmeira(126, 96, .8) + mar(90, 142))
const praia = svg(150, 112, chao(75, 104, 70)
  + '<path d="M78 58q14-18 28 0zM112 60q10-12 22 0z" fill="#557a3c"/>' + mar(56, 142) + mar(68, 142)
  + '<path d="M4 80q40-14 76 2t66 6v16H4z" fill="url(#am)"/>' + palmeira(24, 90, 1.1) + palmeira(40, 94, .8) + mato(122, 92, 11))
const lagoa = svg(150, 112, chao(75, 104, 70) + mar(34, 142)
  + '<path d="M4 50q70-10 142 4v10H4z" fill="url(#am)"/><path d="M4 62h142v36H4z" fill="#678f45"/>'
  + '<path d="M28 74q18-14 52-6t44 6q-8 18-48 16t-48-16z" fill="#7a3c24"/><path d="M48 76h22M82 82h18" stroke="#d99a6a" fill="none"/>'
  + mato(22, 70, 11) + mato(132, 74, 10, '#3f6b35') + mato(40, 98, 9, '#3f6b35') + mato(110, 98, 10))

const mergulho = svg(150, 112, chao(75, 104, 70)
  + '<rect x="6" y="30" width="138" height="70" rx="14" fill="url(#az)"/>'
  + '<path d="M30 32q10-20 22 0zM60 32q14-26 28 0zM98 32q10-16 20 0z" fill="#557a3c"/><path d="M6 32q17-7 34 0t34 0t34 0t36 0" fill="none" stroke="#f4ecd9" stroke-width="2"/>'
  + [[34, 58, '#f7dc92'], [56, 74, '#c8643c'], [112, 52, '#f7dc92']].map(([x, y, c]) => `<path d="M${x} ${y}q9-9 18 0q-9 9-18 0zM${x} ${y}l-7-5v10z" fill="${c}"/>`).join('')
  + '<path d="M78 66q14-4 26 4" stroke="#f4ecd9" stroke-width="7" fill="none"/><circle cx="73" cy="64" r="6" fill="#a9714b"/><path d="M104 70l12 2m-12-2l10 9" stroke="#f4ecd9" stroke-width="3" fill="none"/><circle cx="66" cy="52" r="2.5" fill="none" stroke="#f4ecd9"/><circle cx="61" cy="44" r="1.8" fill="none" stroke="#f4ecd9"/>'
  + '<path d="M14 100q4-18 0-28m12 28q-4-12 2-22m98 22q-5-16 2-30" fill="none" stroke="#8fbf6a" stroke-width="3"/>')

const naufragio = svg(150, 112, chao(75, 104, 70)
  + '<rect x="6" y="14" width="138" height="88" rx="14" fill="url(#az)"/><path d="M6 24q17-7 34 0t34 0t34 0t36 0" fill="none" stroke="#f4ecd9" stroke-width="2"/>'
  + '<g transform="rotate(-9 75 80)"><path d="M20 70l16 24h76l20-28-26 6-8-4-10 6z" fill="#7a5a45" stroke="#3b2a1f" stroke-width="2"/><path d="M84 72V52h22v18M58 72V38m-10 12h20" fill="none" stroke="#3b2a1f" stroke-width="4"/>'
  + [46, 62, 78, 94].map((x) => `<circle cx="${x}" cy="82" r="3" fill="#24485a"/>`).join('') + '</g>'
  + [[24, 42, '#f7dc92'], [112, 40, '#c8643c'], [96, 30, '#f7dc92']].map(([x, y, c]) => `<path d="M${x} ${y}q9-9 18 0q-9 9-18 0zM${x} ${y}l-7-5v10z" fill="${c}"/>`).join('')
  + '<path d="M14 100q4-18 0-28m114 28q-5-16 2-30" fill="none" stroke="#8fbf6a" stroke-width="3"/>')

// Símbolos das trilhas dos Patrimônios Naturais e das Praias no mapa do Estado
const onda = (y) => `<path d="M16 ${y}q10-6 20 0t20 0t20 0t20 0t20 0t20 0" fill="none" stroke="#f4ecd9" stroke-width="2"/>`
const tartaruga = svg(150, 112, chao(75, 104, 62)
  + '<path d="M40 70q-22-2-32 16q22 4 38-6zM104 70q22-2 36 18q-24 4-42-8zM46 48q-12-20-30-18q4 18 24 28zM96 46q10-20 30-20q-2 20-22 30z" fill="#8a9a52"/>'
  + '<ellipse cx="72" cy="62" rx="40" ry="30" fill="#557a3c" stroke-width="1.5"/><path d="M58 44h28l12 18-12 18H58L46 62zM58 44L50 36M86 44l8-9M98 62h14M86 80l8 10M58 80l-8 10M46 62H32" fill="none" stroke="#c9d79a" stroke-width="1.8"/>'
  + '<path d="M106 54q8-14 24-9q10 8 0 17q-14 7-24-8z" fill="#9aaa60"/><circle cx="123" cy="51" r="2.2" fill="#3d2a1c" stroke="none"/>')
const garca = svg(150, 112, chao(75, 104, 70) + mar(82, 142)
  + '<path d="M62 70v26m16-24v24M62 96l-7 4m7-4l7 4m9-4l-7 4m7-4l7 4" stroke="#b5652b" stroke-width="2.4" fill="none"/>'
  + '<path d="M36 70q10-26 40-20q18 4 16-14q-3-16 8-22q12-4 14 7l22 6l-24 3q-10 4-8 14q4 24-18 30q-24 8-50-4z" fill="url(#p)" stroke-width="1.4"/>'
  + '<path d="M44 66q20-14 40 0q-20 8-40 0z" fill="#d8cbb0"/><circle cx="105" cy="21" r="2" fill="#3d2a1c" stroke="none"/><path d="M114 25l22 6l-24 2z" fill="url(#am)"/>'
  + mato(22, 98, 12, '#3f6b35') + mato(128, 98, 13))
const farol = svg(150, 140, chao(75, 132, 72) + mar(104, 142)
  + '<path d="M22 116q12-30 52-30t54 30z" fill="url(#pd)"/>' + mato(36, 108, 12) + mato(112, 108, 11, '#3f6b35')
  + '<path d="M62 90L67 34h18l5 56z" fill="url(#p)" stroke-width="1.3"/><path d="M65.5 52h21l1.2 13H64.3z" fill="url(#t)"/>'
  + '<rect x="63" y="28" width="26" height="6" fill="url(#pd)"/><rect x="68" y="16" width="16" height="12" fill="url(#am)"/><path d="M66 16q10-14 20 0z" fill="url(#t)"/><path d="M76 6V2" fill="none" stroke-width="1.6"/>'
  + '<path d="M66 22L28 12M66 24L30 28M86 22l38-10M86 24l36 4" stroke="#f7dc92" stroke-width="2.4" fill="none"/>' + jan(72, 74, 8, 14) + jan(73, 40, 6, 9))
const guardasol = svg(150, 112, chao(75, 104, 70) + mar(50, 142) + mar(62, 142)
  + '<path d="M4 76q40-12 76 2t66 4v20H4z" fill="url(#am)"/>'
  + '<path d="M58 34l12 62" stroke="#7a5330" stroke-width="3" fill="none"/><path d="M14 42Q30 8 62 12Q94 14 102 40q-12-8-22-1q-10-9-22-1q-10-8-22 2q-12-7-22 2z" fill="#e2603b" stroke-width="1.3"/>'
  + '<path d="M58 13Q42 20 36 39q11-7 22-1zM62 13q14 7 18 26q-11-7-22-1z" fill="#fff3d6"/>'
  + '<circle cx="112" cy="90" r="9" fill="#ffd84d"/><path d="M103 90q9-6 18 0M112 81q-6 9 0 18" fill="none" stroke="#e2603b" stroke-width="1.4"/>'
  + '<path d="M82 96l22-4 4 8-22 4z" fill="#2f9fb3"/>' + palmeira(136, 92, .9))
const jangada = svg(150, 112, chao(75, 104, 66) + mar(80, 142)
  + '<path d="M14 80h112l-10 12H26z" fill="url(#pd)"/><path d="M30 80v12M52 80v12M74 80v12M96 80v12" fill="none"/>'
  + '<path d="M70 80V8" stroke-width="2.4" fill="none"/><path d="M72 10q44 26 50 62H72z" fill="url(#p)" stroke-width="1.3"/><path d="M72 34q22 6 34 18" fill="none" stroke="#e2603b" stroke-width="5"/><path d="M68 16L36 70h32z" fill="url(#am)"/>' + onda(98))
const peixes = svg(90, 80, [[18, 24, '#f7dc92'], [46, 46, '#e8874f'], [14, 62, '#bfe3df']].map(([x, y, cor]) => `<path d="M${x} ${y}q14-13 30 0q-16 13-30 0zM${x} ${y}l-10-8v16z" fill="${cor}"/><circle cx="${x + 22}" cy="${y - 2}" r="1.6" fill="#3d2a1c" stroke="none"/>`).join(''))
const veleiro = svg(90, 80, '<path d="M14 58h62q-8 12-20 12H30q-12 0-16-12z" fill="#2f9fb3"/><path d="M44 58V6" stroke-width="2" fill="none"/><path d="M46 8q28 22 30 44H46z" fill="url(#p)"/><path d="M41 14L18 52h23z" fill="#e2603b"/><path d="M2 74q8-5 16 0t16 0t16 0t16 0t16 0" fill="none" stroke="#f4ecd9" stroke-width="2"/>')

// Patrimônios do centro, quilombos e montanhas
const gruta = svg(150, 112, chao(75, 104, 70) + '<path d="M16 104q2-44 34-70q26-22 50-2q30 24 36 72z" fill="url(#pd)"/>' + pedras(34, 44, 82, 50, 40)
  + '<path d="M58 104V74a17 19 0 0 1 34 0v30z" fill="#33241a" stroke="#d2b696" stroke-width="3"/><path d="M75 66q-7 8-5 26h10q2-18-5-26z" fill="#dfe8f2"/>' + cruz(75, 22, 14) + mato(22, 104, 11) + mato(128, 104, 12, '#6b8c45'))
const casacultura = svg(150, 112, chao(75, 104, 70) + '<path d="M24 104V46h102v58z" fill="url(#p)" stroke-width="1.4"/>' + telha('M16 47L40 24h70l24 23z', 18, 24, 114, 24)
  + [34, 57, 82, 105].map((x) => jan(x, 54, 11, 17) + (x === 57 ? '' : jan(x, 80, 11, 17))).join('') + '<path d="M57 104V85a6 7 0 0 1 12 0v19z" fill="#4a2f1d"/>' + mato(16, 104, 9) + mato(136, 104, 10, '#6b8c45'))
const cemiterio = svg(150, 112, chao(75, 104, 70) + '<path d="M14 104V72h36v32M100 104V72h36v32" fill="url(#p)"/><path d="M50 104V52l25-22 25 22v52z" fill="url(#p)" stroke-width="1.4"/>'
  + '<path d="M62 104V76a13 14 0 0 1 26 0v28z" fill="#33241a"/><path d="M68 104V68M75 104V63M82 104V68M62 86h26" stroke="#b9ab94" stroke-width="1.6" fill="none"/>' + cruz(75, 30, 18) + cruz(32, 72, 11) + cruz(118, 72, 11) + palmeira(12, 102, 1.2) + palmeira(138, 102, 1.3))
// Quilombos: casas de alvenaria com varanda, quintal plantado, o quitungo (casa de farinha) e o congo
// telhado em trapézio: as fileiras de telhas não passam das bordas
const telhado = (a, b, yc, c, d, yb, n) => `<path d="M${a} ${yb}L${c} ${yc}H${d}L${b} ${yb}z" fill="url(#t)"/>` + rep(n - 1, (i) => `<path d="M${c + (d - c) * (i + 1) / n} ${yc}L${a + (b - a) * (i + 1) / n} ${yb}" stroke="#7c3519" stroke-width=".6" fill="none"/>`)
const casa = (x, y, s, cor, barra) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="0" y="-38" width="62" height="38" fill="${cor}"/><rect x="0" y="-9" width="62" height="9" fill="${barra}"/>`
  + telhado(-9, 72, -58, 13, 53, -36, 16) + `<path d="M13 -58h40" stroke-width="2.4"/>`
  + jan(8, -28, 11, 14, false) + jan(43, -28, 11, 14, false) + `<path d="M25 0v-25h12V0z" fill="#2f6f73"/><circle cx="34" cy="-12" r="1.1" fill="#f7dc92" stroke="none"/>`
  + `<path d="M-7 -33h76l-4 6H-3z" fill="#a84d29"/><path d="M-1 -27V0M22 -27V0M40 -27V0M63 -27V0" stroke="#f8f1e0" stroke-width="2.6"/><path d="M-4 0h70v4H-4z" fill="#b9ab94"/></g>`
const bananeira = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-2.5 0L-1 -30h4L3 0z" fill="#8a9a4a"/>`
  + [[-24, -36, -18, -52], [24, -38, 20, -54], [-20, -20, -14, -44], [22, -18, 18, -40], [-4, -58, -16, -54], [7, -57, 17, -52]].map(([px, py, cx, cy], i) => `<path d="M1 -30Q${cx} ${cy} ${px} ${py}Q${px * .35} ${py + 6} 1 -30z" fill="${i % 2 ? '#5f9140' : '#7cab4c'}" stroke-width=".7"/><path d="M1 -30Q${cx * .7} ${cy + 6} ${px} ${py}" fill="none" stroke="#e4efc4" stroke-width=".6"/>`).join('')
  + `<path d="M3 -28q7 3 6 12" fill="none" stroke-width="1.2"/><path d="M6 -22q6 -1 7 3M6 -18q6 0 6 4M7 -14q4 1 3 5" fill="none" stroke="#e8b830" stroke-width="2.6"/></g>`
const horta = (x, y, n) => rep(n, (i) => mato(x + i * 9, y + (i % 2) * 2, 5, i % 2 ? '#4f7a3a' : '#7cab4c'))
const flores = (x, y, n) => rep(n, (i) => `<circle cx="${x + i * 6}" cy="${y - (i % 2) * 3}" r="2" fill="${['#e0563b', '#f2c33d', '#f7f1e0'][i % 3]}" stroke-width=".5"/>`)
const quilombo = svg(150, 112, chao(75, 104, 72) + '<path d="M4 90q30-30 62-18q34-22 80 16v16H4z" fill="#a9c47c" stroke="none"/>'
  + bananeira(20, 98, 1.15) + casa(91, 90, .68, '#f4c96b', '#b5562f') + bananeira(139, 100, 1) + casa(32, 102, 1, '#fbf3df', '#3f7f86') + horta(104, 104, 4) + flores(10, 105, 4) + flores(98, 101, 3))
// tambor de congo: deitado, de madeira, com aros e couro
const congo = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-22 -18q22-6 42 0v18q-20 6-42 0z" fill="#9a5a2e"/><path d="M-12 -21q-4 12 0 24M9 -21q4 12 0 24" fill="none" stroke="#e8c46a" stroke-width="2.2"/><path d="M-20 -17L-12 1L-2 -20L9 1L18 -17" fill="none" stroke="#f3e6c4" stroke-width=".8"/><ellipse cx="20" cy="-9" rx="6" ry="9.5" fill="#efe0c0"/></g>`
// casaca: o reco-reco capixaba, com a cabeça esculpida
const casaca = (x, y, s, g) => `<g transform="translate(${x} ${y}) rotate(${g}) scale(${s})"><path d="M-4 0L-3 -30h6L4 0z" fill="#b9854a"/>${rep(8, (i) => `<path d="M-2.6 ${-5 - i * 3}h5.2" stroke-width=".8"/>`)}<circle cx="0" cy="-36" r="6.5" fill="#8a5a33"/><path d="M-2.5 -37h1M1.5 -37h1M-2 -33q2 1.6 4 0" fill="none" stroke="#f3e6c4" stroke-width="1"/></g>`
const bandeiras = (y) => `<path d="M6 ${y}Q75 ${y + 16} 144 ${y}" fill="none" stroke-width=".8"/>` + rep(12, (i) => { const x = 14 + i * 11, t = (x - 6) / 138, yy = y + 32 * t * (1 - t); return `<path d="M${x - 4} ${yy}h8l-4 9z" fill="${['#c0392b', '#f2c33d', '#2f7d5b', '#2f6f9f'][i % 4]}" stroke-width=".6"/>` })
const tambor = svg(150, 112, chao(75, 104, 72) + '<path d="M6 46V20M144 46V20" stroke="#7a5330" stroke-width="2.4"/>' + bananeira(16, 94, .9) + casa(46, 82, .9, '#fbf3df', '#b5562f') + bananeira(136, 92, .85)
  + bandeiras(20) + congo(52, 104, 1.15) + casaca(84, 105, .95, -6) + casaca(96, 104, .85, 10) + congo(122, 105, .95) + mato(10, 106, 7) + mato(142, 106, 7, '#6b8c45'))
const farinha = svg(150, 112, chao(75, 104, 72) + '<path d="M4 90q40-28 78-14q30-18 64 12v16H4z" fill="#a9c47c" stroke="none"/>'
  + casa(8, 92, .82, '#e9a873', '#7a4a2c') + bananeira(66, 88, .9)
  + '<path d="M70 102V64M138 102V64M104 72V58" stroke="#7a5330" stroke-width="3.4" fill="none"/>' + telhado(60, 148, 46, 82, 126, 68, 17) + '<path d="M82 46h44" stroke-width="2.4"/>'
  + '<path d="M78 102V88h38v14z" fill="#c97a50"/><path d="M75 88h44v-5H75z" fill="#5e3f2e"/><path d="M91 102v-6a6 6 0 0 1 12 0v6z" fill="#33241a"/><path d="M97 101q-3-3 0-7q4 3 1 7z" fill="#f2a13d" stroke="none"/><path d="M83 83q14-11 28 0z" fill="#fbf3dc"/>'
  + '<path d="M120 102l3-15h16l3 15z" fill="#b9854a"/><path d="M123 92h16M122 97h19" fill="none" stroke-width=".7"/><path d="M122 87l9-6 8 6M127 87l12-4" stroke="#8a5f45" stroke-width="3.4" fill="none"/>' + horta(14, 105, 5) + flores(62, 105, 2))
// Montanhas: serras em camadas, a pedra, as igrejas rurais e as quedas-d'água
const monte = (d, cor) => `<path d="${d}" fill="${cor}"/>`
const serra = monte('M2 104Q26 46 46 62Q60 72 70 50Q92 20 112 58Q134 68 148 104z', '#8fae66') + monte('M2 104Q30 74 58 88Q92 62 148 104z', '#6b8c45')
const arvore = (x, y, r) => `<path d="M${x} ${y}v${-r}" stroke="#6b4527" stroke-width="2.2" fill="none"/><circle cx="${x}" cy="${y - r * 1.6}" r="${r}" fill="#4f7a3a"/><circle cx="${x - r * .35}" cy="${y - r * 1.95}" r="${r * .45}" fill="#7cab4c" stroke="none"/>`
// Mirante de Buenos Aires: plataforma comprida, como um píer, avançando sobre o vale
const mirante = svg(150, 112, chao(75, 104, 72) + '<circle cx="122" cy="26" r="12" fill="#f7c95c" stroke="none"/><path d="M2 66q36-6 70 0t76 0v38H2z" fill="#7fb8c9" stroke="none"/><path d="M84 74h20M112 82h24M70 86h14" stroke="#e9f6f8" stroke-width="2" fill="none"/>'
  + monte('M2 104V44Q22 40 34 58Q52 72 66 104z', '#8fae66') + monte('M50 104Q84 84 108 96Q128 84 148 104z', '#4f7a3a')
  + '<path d="M38 66v34M60 66v32M82 66v28M104 66v30M126 66v32M38 84l22-18M60 84l22-18M82 84l22-18M104 84l22-18" stroke="#7a5330" stroke-width="2.6" fill="none"/>'
  + '<path d="M16 58h128v8H16z" fill="#b9854a"/><path d="M30 58v8M46 58v8M62 58v8M78 58v8M94 58v8M110 58v8M126 58v8" stroke-width=".8" fill="none"/>'
  + '<path d="M18 58V44M36 58V44M54 58V44M72 58V44M90 58V44M108 58V44M126 58V44M142 58V44M18 44h124M18 51h124" stroke="#7a5330" stroke-width="2.2" fill="none"/>'
  + arvore(14, 46, 8) + mato(20, 104, 12) + mato(138, 104, 9, '#6b8c45'))
// Pedra do Elefante: o maciço de granito cujo contorno lembra a cabeça e a tromba
const elefante = svg(150, 112, chao(75, 104, 72) + monte('M2 104Q26 70 52 80L96 104z', '#8fae66')
  + '<path d="M30 104C28 72 36 40 62 28C82 18 108 24 118 44C126 60 120 68 126 80C130 90 134 96 140 104H112C108 94 108 84 100 76C94 88 86 92 84 104z" fill="url(#pd)" stroke-width="1.4"/>'
  + '<path d="M44 92C40 70 48 48 64 38M58 98C52 76 62 58 76 50M96 34C108 44 108 58 118 70M70 30q14 10 30 6" fill="none" stroke="#6e5a48" stroke-width="1.4"/><path d="M62 32q22-10 44 6" fill="none" stroke="#e3cdb0" stroke-width="3"/><path d="M90 58q8-5 16 1M93 56l-3 5M98 55l-1 6M103 57l2 5" fill="none" stroke="#3f2d1f" stroke-width="1.6"/>'
  + arvore(20, 104, 8) + arvore(36, 104, 6) + mato(64, 104, 14) + mato(96, 104, 12, '#6b8c45') + arvore(142, 104, 7))
const cruzeiro = svg(150, 112, chao(75, 104, 72) + monte('M4 104Q40 84 54 62L75 34L94 58Q112 88 146 104z', '#8fae66') + '<path d="M54 62L75 34L94 58l-10-2-8 10-8-8z" fill="url(#pd)"/>' + cruz(75, 34, 30) + '<path d="M40 104q26-14 24-30q14-4 12-16" fill="none" stroke="#f4e3b5" stroke-width="3" stroke-dasharray="4 4"/>' + arvore(24, 104, 8) + arvore(122, 104, 8) + mato(100, 104, 11))
const igrejinha = (cor, barra, topo) => svg(150, 112, chao(75, 104, 72) + serra + `<path d="M44 104V56L75 ${topo}l31 ${56 - topo}v48z" fill="${cor}" stroke-width="1.4"/><path d="M44 94h62v10H44z" fill="${barra}"/><path d="M38 60L75 ${topo - 5}l37 ${65 - topo}" fill="none" stroke="#a84d29" stroke-width="5"/><path d="M65 104V84a10 11 0 0 1 20 0v20z" fill="${barra}"/><path d="M75 74v30" stroke-width=".8"/>` + jan(51, 66, 9, 15) + jan(90, 66, 9, 15) + `<circle cx="75" cy="56" r="7" fill="url(#az)"/>` + cruz(75, topo - 4, 14) + arvore(24, 104, 9) + arvore(128, 104, 8) + mato(38, 105, 7) + mato(112, 105, 7, '#6b8c45'))
const capela = igrejinha('url(#p)', '#2f6f73', 32)
const capelabento = igrejinha('#f6d98b', '#8a4b2a', 34)
const capelajoao = svg(150, 112, chao(75, 104, 72) + serra + '<path d="M36 104V56h54v48z" fill="url(#p)" stroke-width="1.4"/><path d="M36 56q10 0 11-9q10 0 16-14q6 14 16 14q1 9 11 9z" fill="url(#p)" stroke-width="1.3"/><path d="M90 104V38h24v66z" fill="url(#p)" stroke-width="1.4"/><path d="M90 38q0-14 12-18q12 4 12 18z" fill="#a84d29"/>' + jan(45, 62, 9, 14) + jan(72, 62, 9, 14) + jan(97, 46, 10, 13) + '<path d="M54 104V84a9 10 0 0 1 18 0v20z" fill="#4a2f1d"/>' + cruz(63, 33, 14) + cruz(102, 20, 10) + arvore(20, 104, 9) + arvore(134, 104, 8) + mato(122, 105, 8))
// quedas-d'água: paredão de rocha, o véu de água, o poço e a mata
const agua = (d, fios) => `<path d="${d}" fill="#bfe4ee"/><path d="${fios}" stroke="#fff" stroke-width="2.4" fill="none"/>`
const poco2 = (rx, areia) => (areia ? `<ellipse cx="75" cy="99" rx="${rx + 9}" ry="11" fill="#eed9a0"/>` : '') + `<ellipse cx="75" cy="97" rx="${rx}" ry="8" fill="#5fabc0"/><path d="M${75 - rx + 8} 97q8-4 16 0M${75 + 6} 100q9-4 18 0" stroke="#e9f6f8" stroke-width="1.6" fill="none"/>`
const paredao = '<path d="M14 100V44Q20 26 40 30L58 24v76zM92 100V24l18 8q22-6 26 14v54z" fill="url(#pd)"/>'
const margem = arvore(16, 46, 9) + arvore(34, 32, 8) + arvore(116, 34, 8) + arvore(136, 48, 9) + mato(24, 104, 11) + mato(128, 104, 11, '#6b8c45')
const pedra = (x, y, r) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * .6}" fill="#9a8270"/>`
const cachoeira = svg(150, 112, chao(75, 104, 72) + paredao + agua('M56 24h38l4 30q-8 8-4 18l8 26H48l8-28q4-10-2-18z', 'M64 27q-4 20 2 40t-6 28M76 25v30q6 18 0 40M87 27q4 22-2 38t8 30') + poco2(40) + pedra(46, 96, 10) + pedra(108, 98, 9) + pedra(88, 103, 6) + margem)
const cachoeiraalta = svg(150, 112, chao(75, 104, 72) + '<path d="M14 100V40Q30 14 62 14v86zM84 100V14q34 0 52 28v58z" fill="url(#pd)"/>' + agua('M62 14h22l6 84H58z', 'M68 16l-3 80M74 15v82M80 16l4 80') + poco2(30) + arvore(20, 44, 10) + arvore(44, 22, 9) + arvore(106, 22, 9) + arvore(132, 46, 10) + mato(34, 104, 13) + mato(116, 104, 13, '#6b8c45'))
const degrau = (x, y, w) => `<path d="M${x - 8} ${y}h${w + 16}v22H${x - 8}z" fill="url(#pd)"/><path d="M${x} ${y - 2}h${w}l3 22H${x - 3}z" fill="#bfe4ee"/><path d="M${x + w * .2} ${y}v19M${x + w * .5} ${y}v19M${x + w * .8} ${y}v19" stroke="#fff" stroke-width="2.2" fill="none"/>`
const cachoeiradegraus = svg(150, 112, chao(75, 104, 72) + degrau(52, 28, 46) + degrau(40, 50, 70) + degrau(28, 72, 94) + poco2(56) + arvore(32, 50, 9) + arvore(118, 50, 9) + arvore(18, 76, 9) + arvore(134, 76, 9) + mato(14, 104, 10) + mato(138, 104, 10, '#6b8c45'))
const cachoeirapoco = svg(150, 112, chao(75, 104, 72) + '<path d="M30 92V58q14-22 34-18l4-6h18l6 8q20 0 28 18v32z" fill="url(#pd)"/>' + agua('M66 38h20l8 56H58z', 'M71 40l-4 52M77 40v54M83 40l5 52') + poco2(48, true) + arvore(30, 66, 10) + arvore(120, 66, 10) + '<path d="M128 96V70" stroke="#7a5330" stroke-width="2" fill="none"/><path d="M112 74q16-18 32 0z" fill="#e0563b"/>' + mato(18, 104, 9))

const FONTES = { cruzeiro, capelabento, capelajoao, cachoeiraalta, cachoeiradegraus, cachoeirapoco, gruta, casacultura, cemiterio, quilombo, tambor, farinha, mirante, elefante, capela, cachoeira, tartaruga, garca, farol, guardasol, jangada, peixes, veleiro, mergulho, naufragio, mangue, morro, praia, lagoa, igreja, ruinas, radium, poco, penha, palacio, santuario, navio }
export const url = (nome) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(FONTES[nome])
export const NOMES = Object.keys(FONTES)
