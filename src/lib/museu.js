// Museu Virtual: atividade de Arte do 6º ao 9º ano. Um museu por trimestre, 5 obras e 10 missões, com as habilidades das Orientações Curriculares 2026 da SEDU-ES.
// As obras ficam nas salas; a ordem das alternativas muda para cada estudante. O currículo de Arte não indica descritores.
import { sorteio } from './feira.js'
import { OBRAS, SALAS } from './museuSalas.js'

export const ANOS = [6, 7, 8, 9]
export const TOTAL = 10
// Monta um acervo (museu, galerias). Questão no formato dos outros bancos: [habilidade, descritor, cena, pergunta, certa, errada, errada, errada, explicação, obra, dica]
// n = número da habilidade de Arte (EF69AR) ou um mapa { ano: código completo } para outros componentes
const comES = (c) => (c.startsWith('EF69AR') ? `${c}/ES` : c)
export function montar(jogo, salas, obraDe) {
  const BANCO = Object.fromEntries(Object.entries(salas).map(([chave, [, , obras]]) => [chave, obras.flatMap(([obra, ...perguntas]) =>
    perguntas.map(([n, pergunta, ok, e1, e2, e3, porque, dica]) => {
      const { titulo, autor } = obraDe(obra)
      return [typeof n === 'object' ? n[chave[0]] : `EF69AR${n}-0${chave[0]}`, '', `${titulo} — ${autor}`, pergunta, ok, e1, e2, e3, porque, obra, dica]
    }))]))
  return {
    BANCO, obraDe,
    salaDe: (ano, tri) => { const [nome, cenario, obras] = salas[`${ano}-${tri}`]; return { nome, cenario, obras: obras.map((o) => o[0]) } },
    habilidadesDe: (ano, tri) => BANCO[`${ano}-${tri}`].map((p) => comES(p[0])),
    descritoresDe: () => [],
    // O id é a posição da missão (é ele que fica gravado)
    missoesDe: (ano, tri, semente) => {
      const r = sorteio(`${semente}|${jogo}|${ano}-${tri}`)
      return BANCO[`${ano}-${tri}`].map(([hab, , texto, pergunta, ok, e1, e2, e3, porque, obra, dica], i) =>
        ({ id: i + 1, hab: comES(hab), texto, pergunta, ok, opcoes: r.mistura([ok, e1, e2, e3]), porque, obra, dica }))
    },
    resultado: (ano, tri, feitas) => {
      const habilidades = {}
      BANCO[`${ano}-${tri}`].forEach(([c], i) => {
        const x = (habilidades[comES(c)] ||= { certas: 0, feitas: 0 })
        if (feitas[i] === '-') return
        x.feitas++; if (feitas[i] === '1') x.certas++
      })
      return { habilidades, descritores: {} }
    },
  }
}

const obraDoMet = (id) => { const [titulo, autor, data, som, relevo] = OBRAS[id]; return { id, titulo, autor, data, som, relevo, src: `/museu/${id}.webp`, credito: 'The Metropolitan Museum of Art (acesso aberto, CC0)' } }
export const { BANCO, obraDe, salaDe, habilidadesDe, descritoresDe, missoesDe, resultado } = montar('museu', SALAS, obraDoMet)
