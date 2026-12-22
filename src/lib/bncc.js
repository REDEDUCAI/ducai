import { nivelDaTurma } from './ano.js'

// Disciplina sem arquivo (ex.: Projeto de Vida) devolve lista vazia: a SEDU não publica lista de habilidades para ela
const cache = {}
export function carregarBncc(codigoComponente) {
  if (!cache[codigoComponente]) cache[codigoComponente] = fetch(`/curriculo/${codigoComponente}.json?v=3`).then((r) => r.json()).catch(() => [])
  return cache[codigoComponente]
}
export const anoDaTurma = nivelDaTurma
// Quando a mesma habilidade volta em outro trimestre com conteúdo diferente, usa o do trimestre pedido (campos ot, et e dt)
export const doTrimestre = (h, tri) => (h.ot || h.et || h.dt ? { ...h, o: h.ot?.[tri] || h.o, e: h.et?.[tri] || h.e, d: h.dt?.[tri] || h.d } : h)
