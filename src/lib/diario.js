import { useEffect, useState } from 'react'
import { supabase } from './supabase'

export { ANO_LETIVO as ANO } from './ano'
export const fmtData = (s) => (s ? s.slice(0, 10).split('-').reverse().join('/') : '')
export const hoje = () => new Date().toLocaleDateString('sv-SE')
export const num = (v) => (v === '' || v === null || v === undefined ? null : Number(String(v).replace(',', '.')))
export const arred = (v) => Math.round(v * 10) / 10

// Alunos ativos da turma, por número de chamada
export function useAlunos(turmaId) {
  const [alunos, setAlunos] = useState([])
  useEffect(() => {
    if (!turmaId) return setAlunos([])
    supabase.from('alunos').select('id,numero,nome').eq('turma_id', turmaId).eq('ativo', true).order('numero').order('nome').then(({ data }) => setAlunos(data || []))
  }, [turmaId])
  return alunos
}

// Exercícios domiciliares (Decreto-Lei 1.044/1969 e Lei 6.202/1975) compensam as faltas do período
export const TIPOS_ATESTADO = {
  atestado_medico: 'Atestado médico (falta justificada)',
  exercicios_domiciliares: 'Exercícios domiciliares (faltas compensadas)',
  outro: 'Outro documento',
}

// Frequência = aulas assistidas / aulas dadas. Faltas em período de exercícios domiciliares são compensadas.
// Faltas iniciais (aluno vindo de outra escola, lançadas pelo pedagógico) somam às faltas.
export function calcularFrequencia(aulas, alunos, atestados, ini = []) {
  const comp = (id, d) => atestados.some((x) => x.tipo === 'exercicios_domiciliares' && x.aluno_id === id && d >= x.inicio && d <= x.fim)
  const total = aulas.reduce((s, a) => s + a.aulas, 0)
  return Object.fromEntries(alunos.map((al) => {
    let faltas = 0, compensadas = 0
    aulas.forEach((a) => { const f = a.diario_faltas.find((x) => x.aluno_id === al.id); if (f) { faltas += f.faltas; if (comp(al.id, a.data)) compensadas += f.faltas } })
    ini.forEach((x) => { if (x.aluno_id === al.id) faltas += x.faltas || 0 })
    const pct = total ? Math.max(0, Math.round(((total - faltas + compensadas) / total) * 1000) / 10) : null
    return [al.id, { total, faltas, compensadas, pct }]
  }))
}


// Nota do trimestre = maior entre a soma das avaliações e a recuperação trimestral (decisão do usuário, 17/12/2026)
export function notaTrimestreAluno(d, alunoId, tri, compId) {
  const avs = d.avs.filter((a) => a.trimestre === tri && (!compId || a.componente_id === compId))
  const i = (d.ini || []).find((x) => x.aluno_id === alunoId && x.trimestre === tri && (!compId || x.componente_id === compId) && x.nota !== null)
  if (!avs.length && !i) return null
  const s = avs.reduce((x, a) => x + Number(a.notas_lancamentos.find((l) => l.aluno_id === alunoId)?.nota || 0), 0) + Number(i?.nota || 0)
  const r = d.rec.find((x) => x.aluno_id === alunoId && x.trimestre === tri && (!compId || x.componente_id === compId))
  return r && Number(r.nota) > s ? Number(r.nota) : s
}
// Regimento, arts. 137, 144 e 146
export function situacaoFinal({ completo, total, fr, recf }) {
  if (!completo) return 'Em curso'
  if (fr !== null && fr !== undefined && fr < 75) return 'Reprovado por frequência'
  if (total >= 60) return 'Aprovado'
  if (recf === null || recf === undefined || isNaN(recf)) return 'Recuperação final'
  return recf >= 60 ? 'Aprovado após recuperação final' : 'Reprovado'
}
