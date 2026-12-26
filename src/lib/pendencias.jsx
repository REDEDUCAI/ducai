import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from './supabase'
import { semanaDoRelatorio } from './semana'
import { ANO_LETIVO } from './ano'
import { modoDe, escolaDoContexto, supervisiona } from './modo'
import { carregarCompromissos, encerradoSemInfo, iso, soma } from './planner'

// Avisos de montagem da equipe da turma: tarefa da secretaria escolar (e do admin)
const POR_TURMA = ['Turmas sem aluno cadastrado', 'Turmas sem professor vinculado']
export const soSecretaria = (tipo) => ['Turmas sem pedagogo supervisor', 'Turmas sem pedagogo orientador', 'Disciplinas sem professor'].some((p) => tipo.startsWith(p))

const Ctx = createContext(null)

// Pendências do usuário: cadastros (admin), planos para aprovar (supervisor/admin) e planos devolvidos (professor)
export function PendenciasProvider({ perfil, children }) {
  const [p, setP] = useState({ cadastros: [], paraAprovar: [], devolvidos: [], aprovados: [], recomposicoes: [], ocorrencias: [], relatorio: null, alertas: [], inconsistencias: [], buscaAtiva: 0, plHoje: [], plAtrasados: 0, docsNovos: [], total: 0 })
  // No uso autônomo a conta é só de professor: sem avisos de gestão nem ocorrências do Programa Nota 10
  const autonomo = modoDe(perfil) === 'autonomo'
  const admin = !autonomo && perfil.papel === 'admin'
  const gestor = admin || (!autonomo && perfil.papel === 'pedagogo')
  async function recarregar() {
    const dia = new Date(new Date().setHours(0, 0, 0, 0))
    // Todos os avisos vêm em uma consulta só (migration 0240); o Planner continua à parte
    const [av, pl] = await Promise.all([
      supabase.rpc('inicio_avisos', { p_gestor: gestor, p_admin: admin, p_secretaria: !!perfil.secretaria, p_escola: perfil.escola_id || null, p_ano: ANO_LETIVO, p_email: perfil.email || '' }),
      carregarCompromissos(perfil, escolaDoContexto(perfil), soma(dia, -7), dia),
    ])
    if (av.error) return // falha de rede: mantém os avisos que já estavam na tela
    // Rede DUCAI: respostas novas e, para a administração, denúncias em aberto
    const [rede, den] = await Promise.all([supabase.rpc('com_avisos'), perfil.papel === 'admin' ? supabase.rpc('com_pendentes') : {}])
    // Planos de recomposição: enviados (pedagogo da turma) e devolvidos (professor)
    const rc = autonomo ? {} : await supabase.from('intervencoes').select('id,titulo,habilidade,habilidades,alunos,objetivo,estrategia,atividade,recursos,verificacao,envio,obs_pedagogo,enviado_em,autor_id,turma_id,componente_id,turmas(nome,pedagogo_id),componentes(nome,codigo),perfis!autor_id(nome)').in('envio', ['enviado', 'devolvido']).is('excluida_em', null)
    const recomposicoes = (rc.data || []).filter((x) => (x.envio === 'enviado' ? x.autor_id !== perfil.id && (admin || supervisiona(perfil, x.turmas)) : x.autor_id === perfil.id))
    // Lembretes do pedagogo ainda não vistos (só rede)
    const lb = autonomo ? {} : await supabase.from('lembretes').select('id,texto,turmas(nome),componentes(nome)').eq('professor_id', perfil.id).is('visto_em', null).order('criado_em', { ascending: false })
    const x_ = av.data
    const [c, a, d, o, al, inc, pp, enc, dn] = ['cadastros', 'paraAprovar', 'meusPlanos', 'ocorrencias', 'alertas', 'inconsistencias', 'paralelas', 'encaminhamentos', 'docsNovos'].map((k) => ({ data: x_[k] }))
    const ba = { data: x_.buscaAtiva }, r = { data: x_.orienta ? [1] : [] }
    const paraAprovar = (a.data || []).filter((x) => admin || supervisiona(perfil, x.turmas))
    const n = { cadastros: c.data || [], paraAprovar, devolvidos: (d.data || []).filter((x) => x.status === 'devolvido'), ocorrencias: (o.data || []).filter((x) => admin || x.turmas?.escola_id === perfil.escola_id) }
    n.alertas = (al.data || []).filter((x) => x.freq_baixa > 0 || x.nota_baixa > 0)
    // Definir o pedagogo supervisor é tarefa da secretaria escolar: o aviso só aparece para ela (e para o admin)
    n.inconsistencias = (inc.data || []).filter((x) => admin || perfil.secretaria || !soSecretaria(x.tipo))
    // Pedagogo: os avisos de turma sem aluno ou sem professor contam só as turmas que ele acompanha
    if (gestor && !admin && !perfil.secretaria && !perfil.nivelRede && n.inconsistencias.some((x) => POR_TURMA.includes(x.tipo))) {
      const { data: minhas } = await supabase.from('turmas').select('nome,alunos!alunos_turma_id_fkey(ativo),vinculos(id)')
        .or(`pedagogo_id.eq.${perfil.id},orientador_id.eq.${perfil.id}`).is('dono_id', null).eq('ano_letivo', ANO_LETIVO)
      const ts = (minhas || []).filter((t) => !/teste/i.test(t.nome))
      const conta = { [POR_TURMA[0]]: ts.filter((t) => !t.alunos?.some((a) => a.ativo)).length, [POR_TURMA[1]]: ts.filter((t) => !t.vinculos?.length).length }
      n.inconsistencias = n.inconsistencias.map((x) => (POR_TURMA.includes(x.tipo) ? { ...x, quantidade: conta[x.tipo] } : x)).filter((x) => x.quantidade > 0)
    }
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
    n.recomposicoes = recomposicoes
    n.lembretes = lb.data || []
    // Rede e Conta Pessoal não misturam avisos: plano aprovado, devolução, paralela e devolutiva são só da rede;
    // o alerta de frequência e nota vale para as turmas do modo em uso
    if (autonomo) Object.assign(n, { devolvidos: [], aprovados: [], paralelas: [], encDevolutivas: 0 })
    if (n.alertas.length) {
      const { data: minhas } = await supabase.from('turmas').select('id').eq('dono_id', perfil.id)
      const proprias = new Set((minhas || []).map((t) => t.id))
      n.alertas = n.alertas.filter((x) => proprias.has(x.turma_id) === autonomo)
    }
    n.respostasRede = rede.data || []
    n.denuncias = den.data || 0
    setP({ ...n, total: n.respostasRede.length + (n.denuncias ? 1 : 0) + n.lembretes.length + n.recomposicoes.length + n.cadastros.length + n.paraAprovar.length + n.devolvidos.length + n.aprovados.length + n.ocorrencias.length + (n.relatorio ? 1 : 0) + n.alertas.length + n.inconsistencias.length + (n.buscaAtiva ? 1 : 0) + n.paralelas.length + n.encPendentes + n.encDevolutivas + n.plHoje.length + n.docsNovos.length + (n.plAtrasados ? 1 : 0) })
  }
  // Com a aba escondida não consulta o banco; ao voltar, atualiza se passou o intervalo
  useEffect(() => {
    let ultima = Date.now()
    const ler = () => { if (document.hidden || Date.now() - ultima < 115000) return; ultima = Date.now(); recarregar() }
    recarregar()
    const t = setInterval(ler, 120000)
    document.addEventListener('visibilitychange', ler)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', ler) }
  }, [perfil.id, autonomo, perfil.escola_ativa_id])
  return <Ctx.Provider value={{ ...p, recarregar }}>{children}</Ctx.Provider>
}
export const marcarAprovadosVistos = (ids) => localStorage.setItem('ducai-aprovados-vistos', JSON.stringify([...new Set([...JSON.parse(localStorage.getItem('ducai-aprovados-vistos') || '[]'), ...ids])].slice(-200)))
export const usePendencias = () => useContext(Ctx)
