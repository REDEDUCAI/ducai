import { useEffect, useState } from 'react'
import { supabase } from './supabase'

export const ANO = 2027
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
export function calcularFrequencia(aulas, alunos, atestados) {
  const comp = (id, d) => atestados.some((x) => x.tipo === 'exercicios_domiciliares' && x.aluno_id === id && d >= x.inicio && d <= x.fim)
  const total = aulas.reduce((s, a) => s + a.aulas, 0)
  return Object.fromEntries(alunos.map((al) => {
    let faltas = 0, compensadas = 0
    aulas.forEach((a) => { const f = a.diario_faltas.find((x) => x.aluno_id === al.id); if (f) { faltas += f.faltas; if (comp(al.id, a.data)) compensadas += f.faltas } })
    const pct = total ? Math.round(((total - faltas + compensadas) / total) * 1000) / 10 : null
    return [al.id, { total, faltas, compensadas, pct }]
  }))
}

