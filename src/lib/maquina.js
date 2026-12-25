// Máquina do Tempo: atividade de História do 6º ao 9º ano, 10 viagens por trimestre, com as habilidades das Orientações Curriculares 2026 da SEDU-ES.
// A ordem das viagens e das alternativas muda para cada aluno (semente = participação).
import { sorteio } from './feira.js'
import { VIAGENS } from './maquinaViagens.js'

export const ANOS = [6, 7, 8, 9]
export const TOTAL = 10
export const habilidadesDe = (ano, tri) => VIAGENS[`${ano}-${tri}`].map((p) => p[0] + '/ES')
export const descritoresDe = (ano, tri) => [...new Set(VIAGENS[`${ano}-${tri}`].map((p) => p[1]).filter(Boolean))].sort()
// O id é a posição da viagem no trimestre (é ele que fica gravado); a ordem na tela é sorteada
export const viagensDe = (ano, tri, semente) => {
  const r = sorteio(`${semente}|maquina|${ano}-${tri}`)
  return r.mistura(VIAGENS[`${ano}-${tri}`].map(([hab, d, texto, pergunta, ok, e1, e2, e3, porque], i) =>
    ({ id: i + 1, hab: hab + '/ES', desc: d, texto, pergunta, ok, opcoes: r.mistura([ok, e1, e2, e3]), porque })))
}
// { habilidades: { código: {certas, feitas} }, descritores: idem } a partir do registro '10--------'
export const resultado = (ano, tri, feitas) => {
  const habilidades = {}, descritores = {}
  VIAGENS[`${ano}-${tri}`].forEach(([c, d], i) => {
    const h = c + '/ES'
    for (const x of [(habilidades[h] ||= { certas: 0, feitas: 0 }), d && (descritores[d] ||= { certas: 0, feitas: 0 })]) {
      if (!x || feitas[i] === '-') continue
      x.feitas++; if (feitas[i] === '1') x.certas++
    }
  })
  return { habilidades, descritores }
}
