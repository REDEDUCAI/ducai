const cache = {}
export function carregarBncc(codigoComponente) {
  if (!cache[codigoComponente]) cache[codigoComponente] = fetch(`/curriculo/${codigoComponente}.json?v=2`).then((r) => r.json())
  return cache[codigoComponente]
}
export const anoDaTurma = (t) => parseInt(t?.serie || t?.nome, 10) || null
