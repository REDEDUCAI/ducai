// DUCAI Expedição, etapa 1: missões do 6º ano (Orientações Curriculares 2026 da SEDU-ES). A mesma conta de pontos é feita no banco.
export const HABILIDADES = {
  'EF06GE08A/ES': 'Orientação e localização',
  'EF06GE08B/ES': 'Distâncias pelas escalas',
  'EF06GE09/ES': 'Relevo e perfis topográficos',
}
const GUARAPARI = [-40.4997, -20.6713], ANCHIETA = [-40.6456, -20.8052]
// ok = resposta certa; as alternativas são embaralhadas na tela
export const MISSOES = [
  { id: 1, hab: 'EF06GE08A/ES', nome: 'Rosa dos ventos', mapa: { pontos: [[...GUARAPARI, 'Guarapari'], [...ANCHIETA, 'Anchieta']], centro: [-40.57, -20.74], zoom: 9.3 },
    texto: 'O norte está no alto do mapa. Partindo de Guarapari, em que direção fica Anchieta?', opcoes: ['Nordeste', 'Noroeste', 'Sudeste', 'Sudoeste'], ok: 'Sudoeste',
    dica: 'Compare primeiro o que está acima ou abaixo. Depois, o que está à direita ou à esquerda.', porque: 'Anchieta fica abaixo (sul) e à esquerda (oeste) de Guarapari: sudoeste.' },
  { id: 2, hab: 'EF06GE08A/ES', nome: 'Que ponto é este?', mapa: { pontos: [[-41, -20, '★']], centro: [-40.6, -19.8], zoom: 6.4, grade: true },
    texto: 'Leia as linhas do mapa e indique as coordenadas da estrela.', opcoes: ['20° S, 41° O', '41° S, 20° O', '20° N, 41° O', '20° S, 41° L'], ok: '20° S, 41° O',
    dica: 'A latitude vem primeiro. Pense de que lado do Equador e do meridiano de Greenwich o Espírito Santo está.', porque: 'O Espírito Santo fica ao sul (S) do Equador e a oeste (O) de Greenwich. A estrela está no paralelo 20° e no meridiano 41°.' },
  { id: 3, hab: 'EF06GE08A/ES', nome: 'Marque o lugar', mapa: { pontos: [], centro: [-40.6, -19.8], zoom: 6.4, grade: true }, alvo: [-40, -19],
    texto: 'Toque no mapa onde se encontram o paralelo 19° S e o meridiano 40° O.',
    dica: 'Siga uma linha deitada e uma linha em pé até elas se cruzarem.', porque: 'Todo ponto da Terra é o cruzamento de um paralelo (latitude) com um meridiano (longitude).' },
  { id: 4, hab: 'EF06GE08B/ES', nome: 'Escala gráfica', mapa: { pontos: [[...GUARAPARI, 'Guarapari'], [...ANCHIETA, 'Anchieta']], centro: [-40.57, -20.74], zoom: 9.3, escala: true },
    texto: 'Use a escala do mapa. Qual é a distância aproximada, em linha reta, entre Guarapari e Anchieta?', opcoes: ['2 km', '21 km', '120 km', '210 km'], ok: '21 km',
    dica: 'Veja quantas vezes a barra da escala cabe entre os dois pontos.', porque: 'Medindo com a barra da escala, são cerca de 21 km em linha reta. Pela estrada o caminho é mais longo.' },
  { id: 5, hab: 'EF06GE08B/ES', nome: 'Escala numérica',
    texto: 'Em um mapa na escala 1:100.000, duas escolas estão a 4 cm uma da outra. Qual é a distância real?', opcoes: ['400 m', '4 km', '40 km', '400 km'], ok: '4 km',
    dica: '1 cm no mapa vale 100.000 cm no terreno. Quantos metros são 100.000 cm?', porque: '4 × 100.000 cm = 400.000 cm = 4.000 m = 4 km.' },
  { id: 6, hab: 'EF06GE09/ES', nome: 'Perfil do morro', relevo: true,
    texto: 'Este é um morro inventado para o exercício, visto de cima em curvas de nível. Qual perfil mostra o corte de A até B?', opcoes: ['P1', 'P2', 'P3', 'P4'], ok: 'P2',
    dica: 'Linhas muito juntas indicam subida forte; linhas afastadas, subida suave.', porque: 'As curvas estão juntas do lado A (subida forte) e afastadas do lado B (descida suave).' },
]
// Missão 3: aceita o toque a até 25 km do cruzamento pedido
export const km = ([x1, y1], [x2, y2]) => Math.hypot((x2 - x1) * 111.32 * Math.cos((y1 * Math.PI) / 180), (y2 - y1) * 111.2)
export const embaralhar = (l) => l.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map((x) => x[1])
export const resultado = (missoes) => Object.fromEntries(Object.keys(HABILIDADES).map((h) => {
  const ids = MISSOES.filter((m) => m.hab === h).map((m) => String(m.id))
  return [h, { certas: ids.filter((i) => missoes[i]?.a).length, feitas: ids.filter((i) => missoes[i]).length, total: ids.length }]
}))
export const pontuar = (missoes) => Object.values(missoes).reduce((s, x) => s + (!x.a ? 0 : x.d ? 70 : 100), 0)
