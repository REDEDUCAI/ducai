import { REGRAS } from './modelo.js'
// Regras de cálculo do diário (frequência, notas, situação final). Sem tela e sem banco: têm teste em tests/calculos.test.js
// Frequência = aulas assistidas / aulas dadas. Faltas em período de exercícios domiciliares são compensadas.
// Faltas externas (aluno vindo de outra escola, lançadas pelo pedagógico) somam às faltas.
// Situação do aluno, sempre com a data do fato
const SITUACOES = { transferido: 'Transferido', desistente: 'Desistente', abandono: 'Abandono', avancado: 'Avançado', classificado: 'Classificado', reclassificado: 'Reclassificado', reposicionado: 'Reposicionado' }
const br = (s) => s.split('-').reverse().join('/')
export const situacaoAluno = (a) => (a.situacao ? `${SITUACOES[a.situacao]} em ${br(a.situacao_em)}` : a.ativo === false ? 'Inativo' : 'Ativo')
export const matriculaTardia = (a) => (a.entrada_como ? `${SITUACOES[a.entrada_como]} em ${br(a.entrada_em)}` : a.matriculado_em ? `Matriculado em ${br(a.matriculado_em)}` : '')
export const foraDaTurma = (a, data) => (!!a.matriculado_em && data < a.matriculado_em) || (!!a.situacao_em && data >= a.situacao_em)

export function calcularFrequencia(aulas, alunos, atestados, ini = []) {
  const comp = (id, d) => atestados.some((x) => x.tipo === 'exercicios_domiciliares' && x.aluno_id === id && d >= x.inicio && d <= x.fim)
  return Object.fromEntries(alunos.map((al) => {
    // Quem entrou depois ou já saiu só conta as aulas do período em que esteve na turma
    const dele = aulas.filter((a) => !foraDaTurma(al, a.data))
    const total = dele.reduce((s, a) => s + a.aulas, 0)
    let faltas = 0, compensadas = 0
    dele.forEach((a) => { const f = a.diario_faltas.find((x) => x.aluno_id === al.id); if (f) { faltas += f.faltas; if (comp(al.id, a.data)) compensadas += f.faltas } })
    ini.forEach((x) => { if (x.aluno_id === al.id) faltas += x.faltas || 0 })
    const pct = total ? Math.max(0, Math.round(((total - faltas + compensadas) / total) * 1000) / 10) : null
    return [al.id, { total, faltas, compensadas, pct }]
  }))
}


// Nota do trimestre = maior entre a soma das avaliações e a recuperação trimestral (decisão do usuário, 17/12/2026)
// Nota da avaliação com a paralela: vale a maior (nunca diminui)
export function notaEfetiva(a, alunoId) {
  const v = Number(a.notas_lancamentos?.find((l) => l.aluno_id === alunoId)?.nota || 0)
  const p = a.sem_paralela ? null : a.notas_paralela?.find((l) => l.aluno_id === alunoId)
  return p && Number(p.nota) > v ? Number(p.nota) : v
}
export function notaTrimestreAluno(d, alunoId, tri, compId) {
  const avs = d.avs.filter((a) => a.trimestre === tri && (!compId || a.componente_id === compId))
  const i = (d.ini || []).find((x) => x.aluno_id === alunoId && x.trimestre === tri && (!compId || x.componente_id === compId) && x.nota !== null)
  if (!avs.length && !i) return null
  const s = avs.reduce((x, a) => x + notaEfetiva(a, alunoId), 0) + Number(i?.nota || 0)
  const r = d.rec.find((x) => x.aluno_id === alunoId && x.trimestre === tri && (!compId || x.componente_id === compId))
  return r && Number(r.nota) > s ? Number(r.nota) : s
}
// Regimento, arts. 137, 144 e 146
// NOA (rede de Guarapari, definição do usuário 21/12/2026): depois do conselho de classe final, para quem ficou abaixo
// de 60 pontos no ano em até 2 disciplinas; vale 100; a nota maior substitui a atual (nunca diminui); aprova com 60.
const vale = (x) => x !== null && x !== undefined && !isNaN(x)
export function situacaoFinal({ completo, total, fr, recf, noa }) {
  // Ano em andamento: ao atingir 60 pontos já aparece "Aprovado" (pedido do usuário, 21/12/2026);
  // a frequência mínima (75%, art. 137) só se confirma no fim do ano.
  if (!completo) return total >= REGRAS.media ? (fr !== null && fr !== undefined && fr < REGRAS.freq ? `Cursando (frequência abaixo de ${REGRAS.freq}%)` : 'Aprovado') : 'Cursando'
  if (fr !== null && fr !== undefined && fr < REGRAS.freq) return 'Reprovado por frequência'
  if (total >= REGRAS.media) return 'Aprovado'
  if (!vale(recf)) return 'Recuperação final'
  if (recf >= REGRAS.media) return 'Aprovado após recuperação final'
  if (vale(noa)) return Math.max(total, recf, noa) >= REGRAS.media ? 'Aprovado após NOA' : 'Reprovado'
  return 'Reprovado'
}
// Nota anual final do componente: a maior entre o total, a recuperação final e a NOA
export const notaAnualFinal = ({ total, recf, noa }) => Math.max(total, vale(recf) ? recf : 0, vale(noa) ? noa : 0)
// Componentes em que o aluno ficou abaixo de 60 no ano (depois da recuperação final), para saber se pode fazer a NOA (até 2)
export function reprovadosPorNota(d, alunoId) {
  const comps = [...new Set(d.avs.map((a) => a.componente_id))]
  return comps.filter((c) => {
    const n = [1, 2, 3].map((x) => notaTrimestreAluno(d, alunoId, x, c))
    if (!n.every((x) => x !== null)) return false
    const total = n.reduce((s, x) => s + x, 0), r = (d.rf || []).find((x) => x.aluno_id === alunoId && x.componente_id === c)
    return total < REGRAS.media && !(r && Number(r.nota) >= REGRAS.media)
  }).length
}
