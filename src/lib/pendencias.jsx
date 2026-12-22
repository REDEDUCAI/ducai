import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from './supabase'
import { semanaDoRelatorio } from './semana'
import { ANO_LETIVO } from './ano'
import { modoDe, escolaDoContexto } from './modo'
import { carregarCompromissos, encerradoSemInfo, iso, soma } from './planner'

// Avisos de montagem da equipe da turma: tarefa da secretaria escolar (e do admin)
export const soSecretaria = (tipo) => ['Turmas sem pedagogo supervisor', 'Turmas sem pedagogo orientador', 'Disciplinas sem professor'].some((p) => tipo.startsWith(p))

const Ctx = createContext(null)

// Pendências do usuário: cadastros (admin), planos para aprovar (supervisor/admin) e planos devolvidos (professor)
export function PendenciasProvider({ perfil, children }) {
  const [p, setP] = useState({ cadastros: [], paraAprovar: [], devolvidos: [], aprovados: [], ocorrencias: [], relatorio: null, alertas: [], inconsistencias: [], buscaAtiva: 0, plHoje: [], plAtrasados: 0, docsNovos: [], total: 0 })
  // No uso autônomo a conta é só de professor: sem avisos de gestão nem ocorrências do Programa Nota 10
  const autonomo = modoDe(perfil) === 'autonomo'
  const admin = !autonomo && perfil.papel === 'admin'
  const gestor = admin || (!autonomo && perfil.papel === 'pedagogo')
  async function recarregar() {
    const dia = new Date(new Date().setHours(0, 0, 0, 0))
    const [c, a, d, r, o, al, inc, ba, pp, enc, pl, dn] = await Promise.all([
      admin ? supabase.from('perfis').select('id,nome,email,funcao_solicitada,escola_solicitada,modo_trabalho').eq('papel', 'pendente').order('criado_em') : { data: [] },
      gestor ? supabase.from('planos_trimestrais').select('id,trimestre,turmas_ids,enviado_em,observacao_pedagogo,habilidades,avaliacoes,componentes(nome),perfis!professor_id(nome),turmas(nome,pedagogo_id)').eq('status', 'enviado').order('enviado_em') : { data: [] },
      supabase.from('planos_trimestrais').select('id,status,trimestre,devolvido_em,aprovado_em,observacao_pedagogo,componentes(nome),turmas(nome)').in('status', ['devolvido', 'aprovado']).eq('professor_id', perfil.id),
      gestor ? supabase.from('turmas').select('id').eq('orientador_id', perfil.id).limit(1) : { data: [] },
      gestor ? supabase.from('registros_conduta').select('id,turmas(escola_id)').or('tipo.eq.discriminacao,gravidade.in.(grave,gravissima)').is('ciente_em', null) : { data: [] },
      supabase.rpc('alertas_diario'),
      (gestor || perfil.secretaria) && perfil.escola_id ? supabase.rpc('inconsistencias', { p_escola: perfil.escola_id, p_ano: ANO_LETIVO }) : { data: [] },
      gestor || perfil.secretaria ? supabase.rpc('busca_ativa_alertas') : { data: 0 },
      supabase.rpc('paralelas_pendentes'),
      supabase.from('encaminhamentos').select('id,professor_id,devolutiva,visto_professor,destino').or(`devolutiva.is.null,and(professor_id.eq.${perfil.id},visto_professor.eq.false)`),
      carregarCompromissos(perfil, escolaDoContexto(perfil), soma(dia, -7), dia),
      supabase.from('documento_acessos').select('documento_id,documentos!inner(titulo)').eq('email', (perfil.email || '').toLowerCase()).is('visto_em', null).limit(20),
    ])
    const paraAprovar = (a.data || []).filter((x) => admin || x.turmas?.pedagogo_id === perfil.id)
    const n = { cadastros: c.data || [], paraAprovar, devolvidos: (d.data || []).filter((x) => x.status === 'devolvido'), ocorrencias: (o.data || []).filter((x) => admin || x.turmas?.escola_id === perfil.escola_id) }
    n.alertas = (al.data || []).filter((x) => x.freq_baixa > 0 || x.nota_baixa > 0)
    // Definir o pedagogo supervisor é tarefa da secretaria escolar: o aviso só aparece para ela (e para o admin)
    n.inconsistencias = (inc.data || []).filter((x) => admin || perfil.secretaria || !soSecretaria(x.tipo))
    n.buscaAtiva = ba.data || 0
    // Paralela não aplicada em até 15 dias após a avaliação principal (pedido do usuário, 21/12/2026)
    n.paralelas = pp.data || []
    // Encaminhamentos ao pedagógico: pedagogo vê os que aguardam atendimento; professor vê devolutivas novas
    const e = enc.data || []
    n.encPendentes = e.filter((x) => !x.devolutiva && x.professor_id !== perfil.id && (admin || (gestor && (x.destino || 'pedagogo') === 'pedagogo') || (perfil.coordenacao && x.destino === 'coordenacao'))).length
    n.encDevolutivas = e.filter((x) => x.professor_id === perfil.id && x.devolutiva && !x.visto_professor).length
    // Lembretes do Planner: compromissos de hoje ainda pendentes e os dos últimos 7 dias sem confirmação
    const pend = (pl.data || []).filter((x) => x.situacao === 'pendente'), ehHoje = (x) => iso(new Date(x.inicio)) === iso(new Date())
    // Documentos que alguém compartilhou e ainda não foram abertos
    n.docsNovos = dn.data || []
    n.plHoje = pend.filter(ehHoje)
    n.plAtrasados = pend.filter((x) => !ehHoje(x) && encerradoSemInfo(x)).length
    // Plano aprovado nos últimos 7 dias: aviso ao professor até ele clicar (fica guardado no navegador)
    const vistos = JSON.parse(localStorage.getItem('ducai-aprovados-vistos') || '[]')
    n.aprovados = (d.data || []).filter((x) => x.status === 'aprovado' && x.aprovado_em && Date.now() - new Date(x.aprovado_em) < 7 * 864e5 && !vistos.includes(x.id))
    const sem = semanaDoRelatorio()
    n.relatorio = (r.data || []).length && localStorage.getItem('ducai-rel-ocorr') !== sem[0] ? sem : null
    setP({ ...n, total: n.cadastros.length + n.paraAprovar.length + n.devolvidos.length + n.aprovados.length + n.ocorrencias.length + (n.relatorio ? 1 : 0) + n.alertas.length + n.inconsistencias.length + (n.buscaAtiva ? 1 : 0) + n.paralelas.length + n.encPendentes + n.encDevolutivas + n.plHoje.length + n.docsNovos.length + (n.plAtrasados ? 1 : 0) })
  }
  useEffect(() => { recarregar(); const t = setInterval(recarregar, 120000); return () => clearInterval(t) }, [perfil.id, autonomo, perfil.escola_ativa_id])
  return <Ctx.Provider value={{ ...p, recarregar }}>{children}</Ctx.Provider>
}
export const marcarAprovadosVistos = (ids) => localStorage.setItem('ducai-aprovados-vistos', JSON.stringify([...new Set([...JSON.parse(localStorage.getItem('ducai-aprovados-vistos') || '[]'), ...ids])].slice(-200)))
export const usePendencias = () => useContext(Ctx)
