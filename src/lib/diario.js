import { useEffect, useState } from 'react'
import { supabase } from './supabase'

export { ANO_LETIVO as ANO } from './ano'
export const fmtData = (s) => (s ? s.slice(0, 10).split('-').reverse().join('/') : '')
export const hoje = () => new Date().toLocaleDateString('sv-SE')
export const num = (v) => (v === '' || v === null || v === undefined ? null : Number(String(v).replace(',', '.')))
export const arred = (v) => Math.round(v * 10) / 10

// Alunos ativos da turma, por número de chamada. comSaida: também quem foi transferido, desistiu ou avançou (chamada)
export function useAlunos(turmaId, comSaida) {
  const [alunos, setAlunos] = useState([])
  useEffect(() => {
    if (!turmaId) return setAlunos([])
    supabase.from('alunos').select('id,numero,nome,ativo,situacao,situacao_em,matriculado_em,entrada_como,entrada_em').eq('turma_id', turmaId).order('numero').order('nome').then(({ data }) => setAlunos((data || []).filter((a) => a.ativo || (comSaida && a.situacao))))
  }, [turmaId])
  return alunos
}

// Exercícios domiciliares (Decreto-Lei 1.044/1969 e Lei 6.202/1975) compensam as faltas do período
export const TIPOS_ATESTADO = {
  atestado_medico: 'Atestado médico (falta justificada)',
  exercicios_domiciliares: 'Exercícios domiciliares (faltas compensadas)',
  outro: 'Outro documento',
}

export * from './calculos'

// "Hoje" da turma: a data real ou, só em turma de TESTE, a data simulada definida pelo pedagogo
export function useHojeTurma(turmaId) {
  const [d, setD] = useState(null)
  const ler = () => turmaId && supabase.from('turmas').select('nome,data_simulada').eq('id', turmaId).maybeSingle().then(({ data }) => setD({ id: turmaId, teste: /teste/i.test(data?.nome || ''), simulada: data?.data_simulada || null }))
  useEffect(() => { ler() }, [turmaId])
  const ok = !!d && d.id === turmaId
  return { pronto: ok, teste: ok && d.teste, simulada: ok ? d.simulada : null, hoje: (ok && d.simulada) || hoje(), recarregar: ler }
}
