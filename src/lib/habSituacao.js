// Situação das habilidades do ano de uma turma/componente (pedido do usuário, 19/12/2026):
// todas as habilidades do ano no currículo, menos as já trabalhadas nos planos semanais (habilidades + nivelamento).
// trabalhada · atrasada (trimestre previsto já passou) · no período (trimestre atual) · ainda não no período · sem trimestre (só BNCC)
import { supabase } from './supabase'

export const SITUACOES = [
  { id: 'atrasada', nome: 'Atrasadas (ficaram para trás)', cor: '#cf222e' },
  { id: 'periodo', nome: 'Do período atual, ainda não trabalhadas', cor: '#bf8700' },
  { id: 'futura', nome: 'Ainda não estão no período', cor: '#57606a' },
  { id: 'sem_tri', nome: 'Sem trimestre no Currículo ES (só BNCC)', cor: '#8250df' },
  { id: 'trabalhada', nome: 'Já trabalhadas', cor: '#1a7f37' },
]

export function situacaoHabilidades(curriculo, ano, triAtual, trabalhadas) {
  return (curriculo || []).filter((h) => !ano || h.a?.includes(ano)).map((h) => {
    const tri = h.tri || []
    const s = trabalhadas.has(h.c) ? 'trabalhada' : !tri.length ? 'sem_tri' : tri.includes(triAtual) ? 'periodo' : Math.max(...tri) < triAtual ? 'atrasada' : 'futura'
    return { ...h, s }
  })
}

// Códigos trabalhados nos planos semanais da turma/componente no ano (até a semana informada, exclusive)
export async function habilidadesTrabalhadas(turmaId, compId, inicioAno, antesDe) {
  let q = supabase.from('planos_semanais').select('habilidades,nivelamento,semana_inicio').eq('turma_id', turmaId).eq('componente_id', compId)
  if (inicioAno) q = q.gte('semana_inicio', inicioAno)
  if (antesDe) q = q.lt('semana_inicio', antesDe)
  const { data } = await q
  return new Set((data || []).flatMap((p) => [...(p.habilidades || []), ...(p.nivelamento || [])]))
}

export const triDaData = (tris, d) => {
  const t = (tris || []).find((x) => d >= x.inicio && d <= x.fim)
  if (t) return t.numero
  const ant = (tris || []).filter((x) => x.fim < d).map((x) => x.numero)
  return ant.length ? Math.min(3, Math.max(...ant) + 1) : 1
}
