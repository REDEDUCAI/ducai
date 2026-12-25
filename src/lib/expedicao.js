// DUCAI Expedição: missões de Geografia por ano e trimestre. A mesma conta de pontos é feita no banco.
import { BANCO } from './expedicaoBanco.js'
const GUARAPARI = [-40.4997, -20.6713], ANCHIETA = [-40.6456, -20.8052]
// ok = resposta certa; as alternativas são embaralhadas na tela
const CARTOGRAFIA = [
  { id: 1, hab: 'GE08A', nome: 'Rosa dos ventos', mapa: { pontos: [[...GUARAPARI, 'Guarapari'], [...ANCHIETA, 'Anchieta']], centro: [-40.57, -20.74], zoom: 9.3 },
    texto: 'O norte está no alto do mapa. Partindo de Guarapari, em que direção fica Anchieta?', opcoes: ['Nordeste', 'Noroeste', 'Sudeste', 'Sudoeste'], ok: 'Sudoeste',
    dica: 'Compare primeiro o que está acima ou abaixo. Depois, o que está à direita ou à esquerda.', porque: 'Anchieta fica abaixo (sul) e à esquerda (oeste) de Guarapari: sudoeste.' },
  { id: 2, hab: 'GE08A', nome: 'Que ponto é este?', mapa: { pontos: [[-41, -20, '★']], centro: [-40.6, -19.8], zoom: 6.4, grade: true },
    texto: 'Leia as linhas do mapa e indique as coordenadas da estrela.', opcoes: ['20° S, 41° O', '41° S, 20° O', '20° N, 41° O', '20° S, 41° L'], ok: '20° S, 41° O',
    dica: 'A latitude vem primeiro. Pense de que lado do Equador e do meridiano de Greenwich o Espírito Santo está.', porque: 'O Espírito Santo fica ao sul (S) do Equador e a oeste (O) de Greenwich. A estrela está no paralelo 20° e no meridiano 41°.' },
  { id: 3, hab: 'GE08A', nome: 'Marque o lugar', mapa: { pontos: [], centro: [-40.6, -19.8], zoom: 6.4, grade: true }, alvo: [-40, -19],
    texto: 'Toque no mapa onde se encontram o paralelo 19° S e o meridiano 40° O.',
    dica: 'Siga uma linha deitada e uma linha em pé até elas se cruzarem.', porque: 'Todo ponto da Terra é o cruzamento de um paralelo (latitude) com um meridiano (longitude).' },
  { id: 4, hab: 'GE08B', nome: 'Escala gráfica', mapa: { pontos: [[...GUARAPARI, 'Guarapari'], [...ANCHIETA, 'Anchieta']], centro: [-40.57, -20.74], zoom: 9.3, escala: true },
    texto: 'Use a escala do mapa. Qual é a distância aproximada, em linha reta, entre Guarapari e Anchieta?', opcoes: ['2 km', '21 km', '120 km', '210 km'], ok: '21 km',
    dica: 'Veja quantas vezes a barra da escala cabe entre os dois pontos.', porque: 'Medindo com a barra da escala, são cerca de 21 km em linha reta. Pela estrada o caminho é mais longo.' },
  { id: 5, hab: 'GE08B', nome: 'Escala numérica',
    texto: 'Em um mapa na escala 1:100.000, duas escolas estão a 4 cm uma da outra. Qual é a distância real?', opcoes: ['400 m', '4 km', '40 km', '400 km'], ok: '4 km',
    dica: '1 cm no mapa vale 100.000 cm no terreno. Quantos metros são 100.000 cm?', porque: '4 × 100.000 cm = 400.000 cm = 4.000 m = 4 km.' },
  { id: 6, hab: 'GE09', nome: 'Perfil do morro', relevo: true,
    texto: 'Este é um morro inventado para o exercício, visto de cima em curvas de nível. Qual perfil mostra o corte de A até B?', opcoes: ['P1', 'P2', 'P3', 'P4'], ok: 'P2',
    dica: 'Linhas muito juntas indicam subida forte; linhas afastadas, subida suave.', porque: 'As curvas estão juntas do lado A (subida forte) e afastadas do lado B (descida suave).' },
]
export const ANOS = [6, 7, 8, 9]
export const rotuloHab = (ano, h) => (h.startsWith('EF') ? h : `EF0${ano}${h}`)
// tri 4 = Conexões com outras disciplinas; 5 a 7 = Reforço do 1º ao 3º trimestre
export const CONTEUDOS = [1, 2, 3, 5, 6, 7, 4]
export const nomeTri = (t) => (t === 4 ? 'Conexões' : t > 4 ? `Reforço do ${t - 4}º trimestre` : `${t}º trimestre`)
// As 10 missões de um ano e trimestre. No 6º ano, 2º trimestre, entram as 6 de cartografia e mais 4.
export function missoesDe(ano, tri) {
  const banco = (BANCO[`${ano}-${tri}`] || []).map(([hab, texto, ...r]) => {
    if (!r[0].startsWith('@')) return { hab, texto, ok: r[0], opcoes: r.slice(0, 4), porque: r[4] }
    const [camada, codigo] = r[0].slice(1).split(':')
    return { hab, texto, toque: { camada, codigo }, porque: r[1] }
  })
  const base = ano === 6 && tri === 2 ? [...CARTOGRAFIA, ...banco, ...EXTRAS] : banco
  return (tri > 4 ? base : base.slice(0, 10)).map((m, i) => ({ ...m, id: i + 1, nome: m.nome || (m.toque ? 'No mapa' : 'Desafio') }))
}
const EXTRAS = [
  { hab: 'GE06', texto: 'Que atividade transforma a paisagem ao retirar minério do subsolo?', opcoes: ['Mineração', 'Pesca', 'Turismo de observação', 'Apicultura'], ok: 'Mineração', porque: 'A mineração abre cavas e altera o relevo.' },
  { hab: 'GE07', texto: 'Com o crescimento das cidades, é comum que rios urbanos:', opcoes: ['Sejam canalizados e poluídos', 'Fiquem mais limpos sozinhos', 'Deixem de existir na natureza', 'Ganhem mais mata ciliar'], ok: 'Sejam canalizados e poluídos', porque: 'A urbanização sem cuidado degrada os rios.' },
]
// Missão 3: aceita o toque a até 25 km do cruzamento pedido
export const km = ([x1, y1], [x2, y2]) => Math.hypot((x2 - x1) * 111.32 * Math.cos((y1 * Math.PI) / 180), (y2 - y1) * 111.2)
export const embaralhar = (l) => l.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map((x) => x[1])
// Certas e feitas por habilidade, no conjunto da sessão
export const resultado = (lista, feitas) => Object.fromEntries([...new Set(lista.map((m) => m.hab))].map((h) => {
  const ids = lista.filter((m) => m.hab === h).map((m) => String(m.id))
  return [h, { certas: ids.filter((i) => feitas[i]?.a).length, feitas: ids.filter((i) => feitas[i]).length, total: ids.length }]
}))
export const pontuar = (missoes) => Object.values(missoes).reduce((s, x) => s + (!x.a ? 0 : x.d ? 70 : 100), 0)
// Jogos de revisão: sorteiam 10 entre tudo o que o ano viu até o trimestre. Na trilha, as de mapa vêm primeiro.
export const JOGOS = [
  { chave: 'rev1', icone: '🏎️', nome: 'Corrida', sobre: 'Cada resposta move o carro até a chegada.' },
  { chave: 'rev2', icone: '🎈', nome: 'Estoura-balões', sobre: 'Estoure o balão da resposta certa.' },
  { chave: 'rev3', icone: '🎲', nome: 'Trilha dos mapas', sobre: 'Acertou, anda duas casas.' },
]
export function revisaoDe(ano, tri, chave) {
  let tudo = embaralhar((tri === 4 ? [4] : [1, 2, 3].filter((t) => t <= (tri > 4 ? tri - 4 : tri)).concat(tri > 4 ? [tri] : [])).flatMap((t) => missoesDe(ano, t)))
  if (chave === 'rev2') tudo = tudo.filter((m) => m.opcoes && !m.relevo && !m.mapa)
  if (chave === 'rev3') tudo.sort((a, b) => Boolean(b.toque || b.mapa) - Boolean(a.toque || a.mapa))
  return embaralhar(tudo.slice(0, 10))
}
