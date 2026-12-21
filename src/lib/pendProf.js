import { supabase } from './supabase'
import { ANO_LETIVO } from './ano'

const hoje = () => new Date().toLocaleDateString('sv-SE')
const segundaDe = (s) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.toLocaleDateString('sv-SE') }

// Pendências de lançamento por turma e componente no trimestre em curso:
// aulas previstas no plano sem chamada, aulas sem conteúdo, notas faltando, menos de 3 avaliações (Regimento, art. 125, I),
// plano da semana não enviado e diário não assinado depois do fim do trimestre.
export async function pendenciasProfessor(opcoes, trimestres) {
  const h = hoje()
  const tri = trimestres.find((t) => h >= t.inicio && h <= t.fim) || [...trimestres].reverse().find((t) => t.fim < h)
  if (!opcoes?.length) return { tri, itens: [] }
  // Plano trimestral do trimestre em curso ou do próximo (turmas da rede: precisa ser enviado ao pedagogo)
  const triPlano = trimestres.find((t) => t.fim >= h)
  const daRede = opcoes.filter((o) => !o.turma.dono_id)
  let semPlano = []
  if (triPlano && daRede.length) {
    const { data } = await supabase.from('planos_trimestrais').select('turma_id,turmas_ids,componente_id,status').in('turma_id', [...new Set(daRede.map((o) => o.turma.id))]).eq('ano_letivo', ANO_LETIVO).eq('trimestre', triPlano.numero)
    const { data: d2 } = await supabase.from('planos_trimestrais').select('turma_id,turmas_ids,componente_id,status').overlaps('turmas_ids', [...new Set(daRede.map((o) => o.turma.id))]).eq('ano_letivo', ANO_LETIVO).eq('trimestre', triPlano.numero)
    const planos = [...(data || []), ...(d2 || [])]
    semPlano = daRede.filter((o) => !planos.some((pl) => pl.componente_id === o.comp.id && pl.status !== 'rascunho' && pl.status !== 'devolvido' && (pl.turma_id === o.turma.id || (pl.turmas_ids || []).includes(o.turma.id))))
      .map((o) => ({ o, p: [`Plano trimestral do ${triPlano.numero}º trimestre: falta enviar ao pedagogo`] }))
  }
  if (!tri) return { tri: triPlano, itens: semPlano }
  const turmas = [...new Set(opcoes.map((o) => o.turma.id))]
  const [ps, da, av, al, as] = await Promise.all([
    supabase.from('planos_semanais').select('turma_id,componente_id,semana_inicio,status,aulas').in('turma_id', turmas).gte('semana_inicio', segundaDe(tri.inicio)).lte('semana_inicio', tri.fim),
    supabase.from('diario_aulas').select('turma_id,componente_id,data,conteudo').in('turma_id', turmas).gte('data', tri.inicio).lte('data', tri.fim),
    supabase.from('notas_avaliacoes').select('id,turma_id,componente_id,nome,notas_lancamentos(aluno_id)').in('turma_id', turmas).eq('ano_letivo', ANO_LETIVO).eq('trimestre', tri.numero),
    supabase.from('alunos').select('turma_id').in('turma_id', turmas).eq('ativo', true),
    supabase.from('diario_assinaturas').select('turma_id,componente_id').in('turma_id', turmas).eq('ano_letivo', ANO_LETIVO).eq('trimestre', tri.numero),
  ])
  const nAlunos = {}; (al.data || []).forEach((a) => { nAlunos[a.turma_id] = (nAlunos[a.turma_id] || 0) + 1 })
  const semanaAtual = segundaDe(h)
  const itens = opcoes.map((o) => {
    const k = (x) => x.turma_id === o.turma.id && x.componente_id === o.comp.id
    const dias = new Set((da.data || []).filter(k).map((d) => d.data))
    const previstas = (ps.data || []).filter(k).flatMap((p) => (p.aulas || []).filter((a) => a.data && a.data <= h && a.situacao !== 'nao_aplicada').map((a) => a.data))
    const semChamada = [...new Set(previstas.filter((d) => !dias.has(d)))].sort()
    const semConteudo = (da.data || []).filter(k).filter((d) => !d.conteudo?.trim()).map((d) => d.data).sort()
    const avs = (av.data || []).filter(k)
    const notas = avs.filter((a) => a.notas_lancamentos.length < (nAlunos[o.turma.id] || 0)).map((a) => a.nome)
    const planoSemana = (ps.data || []).find((p) => k(p) && p.semana_inicio === semanaAtual)
    const p = []
    if (semChamada.length) p.push(`Chamada não registrada em ${semChamada.length} aula(s) prevista(s): ${semChamada.map((d) => d.slice(8) + '/' + d.slice(5, 7)).join(', ')}`)
    if (semConteudo.length) p.push(`Conteúdo não registrado em ${semConteudo.length} aula(s): ${semConteudo.map((d) => d.slice(8) + '/' + d.slice(5, 7)).join(', ')}`)
    if (notas.length) p.push(`Notas faltando em: ${notas.join(', ')}`)
    const fimMenos15 = new Date(tri.fim + 'T12:00:00'); fimMenos15.setDate(fimMenos15.getDate() - 15)
    if (avs.length < 3 && h >= fimMenos15.toLocaleDateString('sv-SE')) p.push(`${avs.length} avaliação(ões) cadastrada(s) no trimestre; o mínimo é 3 (Regimento, art. 125, I)`)
    if (h <= tri.fim && (!planoSemana || planoSemana.status !== 'enviado')) p.push(planoSemana ? 'Plano desta semana ainda não enviado ao pedagogo' : 'Plano desta semana não registrado')
    if (h > tri.fim && !(as.data || []).some(k)) p.push(`Diário do ${tri.numero}º trimestre não assinado`)
    const sp = semPlano.find((x) => x.o === o); if (sp) p.unshift(sp.p[0])
    return { o, p }
  }).filter((x) => x.p.length)
  return { tri, itens }
}
