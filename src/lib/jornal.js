// Redação do Jornal: atividade de Português do 6º ao 9º ano, 10 pautas por trimestre, com as habilidades das Orientações Curriculares 2026 da SEDU-ES.
// A ordem das pautas e das alternativas muda para cada aluno (semente = participação).
import { sorteio } from './feira.js'
import { PAUTAS } from './jornalPautas.js'

export const ANOS = [6, 7, 8, 9]
export const TOTAL = 10
export const habilidadesDe = (ano, tri) => PAUTAS[`${ano}-${tri}`].map((p) => p[0])
export const descritoresDe = (ano, tri) => [...new Set(PAUTAS[`${ano}-${tri}`].map((p) => p[1] && `D${p[1]}_P`).filter(Boolean))].sort()
// O id é a posição da pauta no trimestre (é ele que fica gravado); a ordem na tela é sorteada
export const pautasDe = (ano, tri, semente) => {
  const r = sorteio(`${semente}|jornal|${ano}-${tri}`)
  return r.mistura(PAUTAS[`${ano}-${tri}`].map(([hab, d, texto, pergunta, ok, e1, e2, e3, porque], i) =>
    ({ id: i + 1, hab, desc: d ? `D${d}_P` : '', texto, pergunta, ok, opcoes: r.mistura([ok, e1, e2, e3]), porque })))
}
// { habilidades: { código: {certas, feitas} }, descritores: idem } a partir do registro '10--------'
export const resultado = (ano, tri, feitas) => {
  const habilidades = {}, descritores = {}
  PAUTAS[`${ano}-${tri}`].forEach(([h, d], i) => {
    for (const x of [(habilidades[h] ||= { certas: 0, feitas: 0 }), d && (descritores[`D${d}_P`] ||= { certas: 0, feitas: 0 })]) {
      if (!x || feitas[i] === '-') continue
      x.feitas++; if (feitas[i] === '1') x.certas++
    }
  })
  return { habilidades, descritores }
}
