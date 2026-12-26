// O personagem que caminha em cada trilha (desenhos originais da DUCAI). A origem é o chão, entre os pés.
const PELE = '#a9714b', TRACO = '#3d2a1c'
function forma(c, pontos, cor, linha = TRACO) {
  c.beginPath(); pontos.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath()
  c.fillStyle = cor; c.fill(); c.strokeStyle = linha; c.lineWidth = 0.9; c.stroke()
}
function bola(c, x, y, rx, ry, cor, de = 0, ate = 7) {
  c.beginPath(); c.ellipse(x, y, rx, ry, 0, de, ate); c.fillStyle = cor; c.fill(); c.strokeStyle = TRACO; c.lineWidth = 0.9; c.stroke()
}
function linha(c, pontos, cor, l) {
  c.beginPath(); pontos.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.strokeStyle = cor; c.lineWidth = l; c.stroke()
}
function pernas(c, passo, cor, l = 3.2) {
  linha(c, [[-2, -9], [-2 + passo * 4, -1]], cor, l); linha(c, [[2, -9], [2 - passo * 4, -1]], cor, l)
  for (const x of [-2 + passo * 4, 2 - passo * 4]) linha(c, [[x, -0.8], [x + 2.6, -0.8]], TRACO, 2.4) // pés para a frente
}
function rosto(c, y) {
  bola(c, 0, y, 4.8, 4.8, PELE)
  c.fillStyle = TRACO; for (const x of [-0.3, 2.6]) { c.beginPath(); c.arc(x, y - 0.4, 0.7, 0, 7); c.fill() }
  c.beginPath(); c.arc(1.2, y + 1.2, 1.5, 0.3, 2.8); c.strokeStyle = TRACO; c.lineWidth = 0.7; c.stroke()
}

// Trilha Cultural: artista de boina, cachecol e caderno de desenho
function cultural(c, passo, s) {
  pernas(c, passo, '#3d2a1c')
  forma(c, [[-6, -8 - s], [-4.5, -20 - s], [4.5, -20 - s], [6, -8 - s]], '#6d3b6e')
  forma(c, [[-4.5, -20 - s], [4.5, -20 - s], [1.5, -17.5 - s], [2.5, -11 - s], [-0.5, -12 - s], [-1, -17.5 - s]], '#e8a33d')
  forma(c, [[3.5, -17 - s], [11, -16 - s], [10, -7 - s], [2.5, -8 - s]], '#f3e6c4')
  linha(c, [[5, -14 - s], [9, -13.5 - s]], '#8a2f1d', 0.8); linha(c, [[4.6, -11.5 - s], [8.6, -11 - s]], '#1f5f7a', 0.8)
  rosto(c, -24.5 - s)
  bola(c, -1, -29.4 - s, 6.6, 3, '#a4492a'); linha(c, [[-1, -32 - s], [0, -34 - s]], TRACO, 1.1)
}

// Trilha dos Patrimônios Naturais: exploradora de cabelo comprido, chapéu, mochila e binóculo
function natureza(c, passo, s) {
  forma(c, [[-9, -19 - s], [-3, -20 - s], [-3, -9 - s], [-9, -10 - s]], '#b5652b')
  pernas(c, passo, PELE, 2.8)
  linha(c, [[-2 + passo * 4, -1], [-0.5 + passo * 4, -1]], '#5a3a22', 3.4); linha(c, [[2 - passo * 4, -1], [3.5 - passo * 4, -1]], '#5a3a22', 3.4)
  bola(c, -1.5, -23 - s, 6.6, 7.6, '#2b1a10')
  forma(c, [[-4.5, -20 - s], [4.5, -20 - s], [5, -13 - s], [-5, -13 - s]], '#3f7d3a')
  forma(c, [[-5, -13 - s], [5, -13 - s], [7, -7.5 - s], [-7, -7.5 - s]], '#c9a86a')
  rosto(c, -24.5 - s)
  bola(c, 0, -29 - s, 8.8, 2.9, '#c9a86a'); bola(c, 0, -29.6 - s, 4.6, 4.2, '#c9a86a', Math.PI, 0)
  linha(c, [[-4.4, -30.3 - s], [4.4, -30.3 - s]], '#3f7d3a', 1.6)
  bola(c, 6.3, -31 - s, 1.8, 1.8, '#e8697a'); bola(c, 6.3, -31 - s, 0.6, 0.6, '#ffd84d')
  linha(c, [[-3.5, -20 - s], [-1.6, -15 - s]], TRACO, 0.7); linha(c, [[3.5, -20 - s], [1.6, -15 - s]], TRACO, 0.7)
  bola(c, -1.7, -14.6 - s, 1.8, 1.8, '#333'); bola(c, 1.7, -14.6 - s, 1.8, 1.8, '#333')
}

// Trilha das Praias: banhista de boné, bermuda florida e prancha
function praia(c, passo, s) {
  c.save(); c.translate(-8.5, -15 - s); c.rotate(-0.22)
  bola(c, 0, 0, 3.6, 16, '#f6f1e3'); linha(c, [[0, -14], [0, 14]], '#e2603b', 1.8); c.restore()
  pernas(c, passo, PELE)
  forma(c, [[-5, -14 - s], [5, -14 - s], [6, -6.5 - s], [1, -6.5 - s], [0, -10 - s], [-1, -6.5 - s], [-6, -6.5 - s]], '#e2603b')
  for (const [x, y] of [[-3, -11], [3, -9], [2.5, -12.5]]) { c.beginPath(); c.arc(x, y - s, 0.9, 0, 7); c.fillStyle = '#ffe08a'; c.fill() }
  forma(c, [[-4, -20 - s], [4, -20 - s], [5, -14 - s], [-5, -14 - s]], '#2f9fb3')
  linha(c, [[-4, -18.5 - s], [-9, -15 - s]], PELE, 2.4); linha(c, [[4, -18.5 - s], [7, -13 - s]], PELE, 2.4)
  rosto(c, -24.5 - s)
  bola(c, 0, -28 - s, 5, 4.4, '#ffd84d', Math.PI, 0); forma(c, [[2, -28.8 - s], [10, -28 - s], [9, -26.8 - s], [2, -27.4 - s]], '#e2603b')
}

export const VIAJANTES = { guarapari: cultural, 'guarapari-natureza': natureza, 'guarapari-praias': praia }
