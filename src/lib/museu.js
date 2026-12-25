// Museu Virtual: atividade de Arte do 6º ao 9º ano. Um museu por trimestre, 5 obras e 10 missões, com as habilidades das Orientações Curriculares 2026 da SEDU-ES.
// As obras ficam nas salas; a ordem das alternativas muda para cada estudante. O currículo de Arte não indica descritores.
import { sorteio } from './feira.js'
import { OBRAS, SALAS } from './museuSalas.js'

export const ANOS = [6, 7, 8, 9]
export const TOTAL = 10
// Mesmo formato dos outros bancos: [habilidade, descritor, cena, pergunta, certa, errada, errada, errada, explicação, obra, dica]
export const BANCO = Object.fromEntries(Object.entries(SALAS).map(([chave, [, , obras]]) => [chave, obras.flatMap(([obra, ...perguntas]) =>
  perguntas.map(([n, pergunta, ok, e1, e2, e3, porque, dica]) =>
    [`EF69AR${n}-0${chave[0]}`, '', `${OBRAS[obra][0]} — ${OBRAS[obra][1]}`, pergunta, ok, e1, e2, e3, porque, obra, dica]))]))

export const salaDe = (ano, tri) => { const [nome, cenario, obras] = SALAS[`${ano}-${tri}`]; return { nome, cenario, obras: obras.map((o) => o[0]) } }
export const obraDe = (id) => { const [titulo, autor, data, som, relevo] = OBRAS[id]; return { id, titulo, autor, data, som, relevo, src: `/museu/${id}.webp` } }
export const habilidadesDe = (ano, tri) => BANCO[`${ano}-${tri}`].map((p) => p[0] + '/ES')
export const descritoresDe = () => []
// O id é a posição da missão no museu (é ele que fica gravado)
export const missoesDe = (ano, tri, semente) => {
  const r = sorteio(`${semente}|museu|${ano}-${tri}`)
  return BANCO[`${ano}-${tri}`].map(([hab, , texto, pergunta, ok, e1, e2, e3, porque, obra, dica], i) =>
    ({ id: i + 1, hab: hab + '/ES', texto, pergunta, ok, opcoes: r.mistura([ok, e1, e2, e3]), porque, obra, dica }))
}
export const resultado = (ano, tri, feitas) => {
  const habilidades = {}
  BANCO[`${ano}-${tri}`].forEach(([c], i) => {
    const x = (habilidades[c + '/ES'] ||= { certas: 0, feitas: 0 })
    if (feitas[i] === '-') return
    x.feitas++; if (feitas[i] === '1') x.certas++
  })
  return { habilidades, descritores: {} }
}
