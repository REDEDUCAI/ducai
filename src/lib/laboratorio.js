// Laboratório de Ciências: atividade do 6º ao 9º ano, 10 experiências por trimestre, com as habilidades das Orientações Curriculares 2026 da SEDU-ES.
// A ordem das experiências e das alternativas muda para cada aluno (semente = participação).
import { sorteio } from './feira.js'
import { EXPERIENCIAS } from './laboratorioExperiencias.js'

export const habilidadesDe = (ano, tri) => EXPERIENCIAS[`${ano}-${tri}`].map((p) => p[0])
export const descritoresDe = (ano, tri) => [...new Set(EXPERIENCIAS[`${ano}-${tri}`].map((p) => p[1]).filter(Boolean))].sort()
// O id é a posição da experiência no trimestre (é ele que fica gravado); a ordem na tela é sorteada
export const experienciasDe = (ano, tri, semente) => {
  const r = sorteio(`${semente}|laboratorio|${ano}-${tri}`)
  return r.mistura(EXPERIENCIAS[`${ano}-${tri}`].map(([hab, d, texto, pergunta, ok, e1, e2, e3, porque], i) =>
    ({ id: i + 1, hab, desc: d, texto, pergunta, ok, opcoes: r.mistura([ok, e1, e2, e3]), porque })))
}
// { habilidades: { código: {certas, feitas} }, descritores: idem } a partir do registro '10--------'
export const resultado = (ano, tri, feitas) => {
  const habilidades = {}, descritores = {}
  EXPERIENCIAS[`${ano}-${tri}`].forEach(([h, d], i) => {
    for (const x of [(habilidades[h] ||= { certas: 0, feitas: 0 }), d && (descritores[d] ||= { certas: 0, feitas: 0 })]) {
      if (!x || feitas[i] === '-') continue
      x.feitas++; if (feitas[i] === '1') x.certas++
    }
  })
  return { habilidades, descritores }
}
