import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { pertoDoLimite, textoDoUso } from '../lib/espaco'
import BotaoTrimestre from '../components/BotaoTrimestre'
import ListaPendencias from '../components/ListaPendencias'
import SituacaoPlanos from '../components/SituacaoPlanos'
import EscolasDaRede from '../components/EscolasDaRede'
import { modoDe, rotuloVinculo, semEscola, supervisiona, temSala } from '../lib/modo'
import { iso } from '../lib/planner'
import PlannerResumo from '../components/PlannerResumo'
import ResumoNota10 from '../components/ResumoNota10'
import Avisos from '../components/Avisos'
import PrimeiroAcesso from '../components/PrimeiroAcesso'
import ResumoEscola from '../components/ResumoEscola'
import EncaminhamentosRecebidos from '../components/EncaminhamentosRecebidos'
import { podeEncaminhar } from '../lib/encaminhar'

// Ícones em traço simples (SVG próprio, sem biblioteca externa)
const I = {
  turmas: 'M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M21 19v-1a4 4 0 0 0-3-3.9M16 3.1a3.5 3.5 0 0 1 0 6.8',
  trimestral: 'M8 2v4M16 2v4M3 9h18M5 4h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2M8 14h3M8 17h6',
  semanal: 'M4 4h16v16H4zM4 9h16M9 9v11M14 9v11',
  aplicacao: 'M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9',
  painel: 'M3 3v18h18M7 15l4-4 3 3 6-6',
  relatorios: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 17v-3M12 17v-6M16 17v-4',
  questoes: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5zM9 8h7M9 12h5',
  provas: 'M9 2h6v4H9zM16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2M8 12h8M8 16h5',
  agenda: 'M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2M12 14v3l2 1',
  planner: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z',
  mapa: 'M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2M9 21h6',
  aee: 'M12 21s-7-4.5-9.5-9A5.5 5.5 0 0 1 12 6a5.5 5.5 0 0 1 9.5 6c-2.5 4.5-9.5 9-9.5 9',
  sala: 'M3 4h18v12H3zM8 20h8M12 16v4',
  escolas: 'M3 21h18M5 21V10l7-5 7 5v11M9 21v-6h6v6',
  usuarios: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 21v-1a6 6 0 0 1 12 0v1M18 8v6M15 11h6',
}

// Atalhos reais, agrupados pelo uso do dia a dia (rede: só no modo Rede; gestor: pedagogo/admin)
const MODULOS = [
  { g: 'Dia a dia', id: 'aplicacao', nome: 'Frequência', desc: 'Chamada do dia e atestados, com salvamento automático', rota: '/frequencia', rede: true },
  { g: 'Dia a dia', id: 'semanal', nome: 'Conteúdos das aulas', desc: 'Conteúdo puxado do plano semanal e observação de cada aula', rota: '/conteudos', rede: true },
  { g: 'Dia a dia', id: 'semanal', nome: 'Plano semanal', desc: 'Previsão por aula, puxada do horário da turma', rota: '/plano-semanal' },
  { g: 'Dia a dia', id: 'relatorios', nome: 'Notas', desc: 'Avaliações, recuperação e resultado do trimestre', rota: '/notas', rede: true },
  { g: 'Dia a dia', id: 'painel', nome: 'Minhas pendências', desc: 'Faltas, conteúdos e notas ainda não lançados', rota: '/pendencias', rede: true },
  { g: 'Dia a dia', id: 'sala', nome: 'DUCAI Sala', desc: 'Roleta, equipes, quiz, forca e cruzadinha', rota: '/sala', sala: true },
  { g: 'Dia a dia', id: 'relatorios', nome: 'Documentos', desc: 'Pastas e textos, com compartilhamento', rota: '/documentos' },
  { g: 'Dia a dia', id: 'planner', nome: 'Planner', desc: 'Prioridades da semana e calendário da rede', rota: '/planner' },
  { g: 'Planejamento', id: 'trimestral', nome: 'Plano trimestral', desc: 'Habilidades do Currículo do ES e da BNCC', rota: '/plano-trimestral' },
  { g: 'Planejamento', id: 'trimestral', nome: 'Atividades de substituição', desc: '3 por disciplina e ano, para o caso de ausência', rota: '/substituicao' },
  { g: 'Planejamento', id: 'aplicacao', nome: 'Planos para aprovar', desc: 'Conferir, aprovar ou devolver com observação', rota: '/para-aprovar', gestor: true },
  { g: 'Planejamento', id: 'painel', nome: 'Acompanhamento da aplicação', desc: 'O planejado foi aplicado?', rota: '/acompanhamento', gestor: true },
  { g: 'Planejamento', id: 'agenda', nome: 'Agenda da turma', desc: 'PDF colorido por disciplina para a sala', rota: '/agenda', rede: true },
  { g: 'Avaliação', id: 'provas', nome: 'Provas', desc: 'Montar, imprimir com QR Code e corrigir', rota: '/provas' },
  { g: 'Avaliação', id: 'questoes', nome: 'Banco de questões', desc: 'Questões ligadas às habilidades', rota: '/questoes' },
  { g: 'Acompanhamento', id: 'turmas', nome: 'Programa Nota 10', desc: 'Ranking, conduta e fechamento', rota: '/nota10', rede: true },
  { g: 'Acompanhamento', id: 'painel', nome: 'Acompanhamento de avaliações', desc: 'Previstas, datas, aplicadas e índice por turma', rota: '/acompanhamento-avaliacoes', rede: true, gestor: true },
  { g: 'Acompanhamento', id: 'usuarios', nome: 'Busca Ativa', desc: 'Alunos com faltas elevadas e ações registradas', rota: '/busca-ativa', rede: true, gestor: true },
  { g: 'Acompanhamento', id: 'mapa', nome: 'Panorama das turmas', desc: 'Notas, faltas e resultado por aluno', rota: '/panorama', rede: true },
  { g: 'Acompanhamento', id: 'aee', nome: 'Educação especial (PEI)', desc: 'PEI por semestre, no modelo da rede', rota: '/educacao-especial', rede: true },
  { g: 'Acompanhamento', id: 'sala', nome: 'Conselho de classe', desc: 'Deliberação por aluno e trimestre', rota: '/conselho', rede: true },
  { g: 'Escola', id: 'turmas', nome: 'Turmas e alunos', desc: 'Turmas, alunos e vínculos', rota: '/turmas' },
  { g: 'Escola', id: 'agenda', nome: 'Horários', desc: 'Grade de aulas de cada turma', rota: '/horario', rede: true },
  { g: 'Escola', id: 'escolas', nome: 'Escolas', desc: 'Cadastro de escolas da rede', rota: '/escolas', admin: true },
  { g: 'Escola', id: 'usuarios', nome: 'Usuários', desc: 'Autorizar profissionais', rota: '/usuarios', admin: true },
]

const COR = { 'Dia a dia': 'dia', Planejamento: 'plan', 'Avaliação': 'aval', Acompanhamento: 'acomp', Escola: 'esc' }

const Icone = ({ d }) => (
  <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
)

export default function Inicio() {
  const { perfil } = useSessao()
  const admin = perfil.papel === 'admin'
  const autonomo = modoDe(perfil) === 'autonomo'
  const gestor = !autonomo && (admin || perfil.papel === 'pedagogo')
  const [n, setN] = useState({})
  // Aviso ao administrador quando o banco ou os arquivos passam de 70% do plano gratuito
  const [uso, setUso] = useState(null)
  // Pedidos de agendamento de espaços que aguardam este pedagogo
  const [agend, setAgend] = useState(0)
  useEffect(() => {
    if (!gestor || !perfil.escola_id) return
    supabase.from('agendamentos').select('turmas(pedagogo_id)').eq('escola_id', perfil.escola_id).eq('situacao', 'pendente').gte('data', iso(new Date()))
      .then(({ data }) => setAgend((data || []).filter((x) => admin || !x.turmas?.pedagogo_id || supervisiona(perfil, x.turmas)).length))
  }, [])
  // Documentos compartilhados comigo: vermelho enquanto há algum sem abrir; depois, azul claro
  const [docs, setDocs] = useState([])
  useEffect(() => { supabase.rpc('meus_documentos').then(({ data }) => setDocs((data || []).filter((x) => x.papel !== 'dono'))) }, [])
  useEffect(() => { if (admin) supabase.rpc('uso_banco').then(({ data }) => setUso(data)) }, [])

  useEffect(() => {
    const conta = (q) => q.then((r) => r.count ?? 0)
    Promise.all([
      conta(autonomo ? (perfil.escola_ativa_id ? supabase.from('turmas').select('*', { count: 'exact', head: true }).eq('dono_id', perfil.id).eq('arquivada', false).eq('escola_id', perfil.escola_ativa_id) : supabase.from('turmas').select('*', { count: 'exact', head: true }).eq('dono_id', perfil.id).eq('arquivada', false)) : perfil.papel === 'professor' ? supabase.from('vinculos').select('turma_id, turmas!inner(dono_id)').eq('professor_id', perfil.id).is('turmas.dono_id', null).then((r) => ({ count: new Set((r.data || []).map((x) => x.turma_id)).size })) : supabase.from('turmas').select('*', { count: 'exact', head: true }).is('dono_id', null)),
      conta(autonomo ? supabase.from('alunos').select('*', { count: 'exact', head: true }).eq('ativo', true) : supabase.from('alunos').select('id, turmas!alunos_turma_id_fkey!inner(dono_id)', { count: 'exact', head: true }).eq('ativo', true).is('turmas.dono_id', null)),
      admin ? conta(supabase.from('perfis').select('*', { count: 'exact', head: true }).eq('papel', 'pendente')) : 0,
    ]).then(([turmas, alunos, pendentes]) => setN({ turmas, alunos, pendentes }))
  }, [])

  const visiveis = MODULOS.filter((m) => (!m.admin || admin) && (!m.gestor || gestor) && (!m.rede || !autonomo) && (!m.sala || temSala(perfil)) && (!m.pessoal || autonomo)).map((m) => (autonomo && m.rota === '/turmas' ? { ...m, nome: 'Minhas turmas', desc: 'Suas turmas e escolas de atuação', rota: '/minhas-turmas' } : m))

  // Equipe da rede sem escola escolhida: primeiro escolhe em qual escola entrar
  if (semEscola(perfil)) return (
    <section className="inicio">
      <div className="cartao painel-topo">
        <div className="pt-saudacao"><h2>Olá, {perfil.nome?.split(' ')[0] || 'bem-vindo(a)'}!</h2><p className="dica">{perfil.escolas?.nome} · Equipe da rede</p></div>
        <div className="pt-acoes"><Link to="/painel-rede" className="acao-rapida azul"><span>📊</span>Painel da rede</Link></div>
      </div>
      <EscolasDaRede perfil={perfil} />
    </section>
  )

  const temResumo = !autonomo && (gestor || perfil.secretaria || perfil.coordenacao)
  const novos = docs.filter((x) => x.novo).length
  return (
    <section className="inicio">
      <div className="cartao painel-topo">
        <div className="pt-saudacao">
          <h2>Olá, {perfil.nome?.split(' ')[0] || 'bem-vindo(a)'}!</h2>
          <p className="dica">{autonomo ? <>{perfil.ativa ? rotuloVinculo(perfil.ativa) : 'Todas as minhas escolas'} · Conta Pessoal</> : <>{rotuloVinculo(perfil.escolas)}{perfil.turnos?.length ? ' · ' + perfil.turnos.join(', ') : ''} · modo Rede</>}</p>
        </div>
        <div className="pt-acoes">
          {(autonomo || perfil.papel === 'professor') && <Link to="/jornada" className="acao-rapida azul"><span>☀️</span>Minha Jornada</Link>}
          {(autonomo || ['professor', 'pedagogo'].includes(perfil.papel)) && <Link to="/aprendizagem?registrar=1" className="acao-rapida verde"><span>✍️</span>Registrar evidência</Link>}
          {(autonomo || ['professor', 'pedagogo'].includes(perfil.papel)) && <Link to="/aprendizagem" className="acao-rapida azul"><span>🧭</span>Mapa da aprendizagem</Link>}
          {!autonomo && perfil.papel === 'professor' && <Link to="/agendamentos?novo=1" className="acao-rapida verde"><span>📍</span>Fazer agendamento</Link>}
          {gestor && <Link to="/agendamentos" className="acao-rapida ambar"><span>📍</span>Agendamentos pendentes{agend > 0 && <b>{agend}</b>}</Link>}
          {(autonomo || admin) && <Link to="/precos" className="acao-rapida ambar"><span>💳</span>Planos</Link>}
          {!autonomo && (admin || perfil.secretaria) && <Link to="/matricula" className="acao-rapida verde"><span>➕</span>Nova matrícula</Link>}
          {!autonomo && <Link to="/registro" className="acao-rapida ambar" title="Registro rápido de conduta"><span>⚡</span>Registros</Link>}
          {!autonomo && podeEncaminhar(perfil) && <Link to="/encaminhamentos" className="acao-rapida azul" title="Encaminhar aluno ao pedagogo ou à coordenação"><span>📨</span>Encaminhar aluno</Link>}
          {!autonomo && (gestor || perfil.secretaria) && <Link to="/busca-ativa" className="acao-rapida terracota" title="Alunos com faltas elevadas"><span>🚸</span>Busca Ativa</Link>}
          {docs.length > 0 && <Link to="/documentos?ver=comigo" className={'acao-rapida ' + (novos ? 'doc-novo' : 'doc-visto')}><span>📄</span>{novos > 1 ? `${novos} documentos novos` : novos ? 'Documento novo' : 'Compartilhados comigo'}<b>Abrir</b></Link>}
        </div>
        {!autonomo && <div className="pt-tri"><BotaoTrimestre perfil={perfil} gestor={gestor} /></div>}
        {!autonomo && <div className="pt-avisos"><Avisos perfil={perfil} /></div>}
      </div>
      {uso && pertoDoLimite(uso) && <p className="aviso">⚠️ {textoDoUso(uso)}. Passou de 70% do limite: planeje a mudança antes de incluir novas escolas.</p>}
      {autonomo && <div className="cartao">
        <h3>🧭 Primeiros passos na Conta Pessoal</h3>
        <p className="dica">Aqui você planeja nas escolas onde atua sem vínculo de rede. Os planos ficam só com você, sem abertura de trimestre e sem aprovação.</p>
        <div className="linha"><Link to="/vinculo" className="acao-rapida"><span>🏫</span>1. Minhas escolas</Link><Link to="/minhas-turmas" className="acao-rapida"><span>👥</span>2. Minhas turmas</Link><Link to="/plano-trimestral" className="acao-rapida"><span>🗓️</span>3. Plano trimestral</Link><Link to="/plano-semanal" className="acao-rapida"><span>📅</span>4. Plano semanal</Link><Link to="/frequencia" className="acao-rapida"><span>✅</span>5. Diário</Link></div>
      </div>}
      {!autonomo && !perfil.nivelRede && ['pedagogo', 'professor'].includes(perfil.papel) && <PrimeiroAcesso perfil={perfil} />}
      {!autonomo && (gestor || perfil.coordenacao) && <EncaminhamentosRecebidos perfil={perfil} />}
      {!autonomo && <div className="cartao pend-hoje">
        <h3>📋 Pendências com prazo hoje</h3>
        <ListaPendencias />
      </div>}
      <PlannerResumo perfil={perfil} />
      {temResumo && <ResumoEscola escolaId={perfil.ativa?.id || perfil.escola_id} />}
      <ResumoNota10 perfil={perfil} />

      {!autonomo && <SituacaoPlanos perfil={perfil} gestor={gestor} />}

      {/* Com o Resumo da escola, turmas e alunos ficam dentro dele (pedido do usuário, 21/12/2026) */}
      {/* Na Conta Pessoal o cartão solto de turmas não aparece (pedido do usuário, 22/12/2026) */}
      {!autonomo && (!temResumo || admin) && <div className="indicadores">
        {!temResumo && <div><strong>{n.turmas ?? '…'}</strong><span>{n.turmas === 1 ? 'turma' : 'turmas'}</span></div>}
        {!autonomo && !temResumo && <div><strong>{n.alunos ?? '…'}</strong><span>alunos ativos</span></div>}
        {admin && <Link to="/usuarios"><strong>{n.pendentes ?? '…'}</strong><span>aguardando autorização</span></Link>}
      </div>}

      {[...new Set(visiveis.map((m) => m.g))].map((g) => (
        <div key={g} className={'bloco-' + COR[g]}>
          <h3 className="grupo-modulos">{g}</h3>
          <div className="modulos">
            {visiveis.filter((m) => m.g === g).map((m) => (
              <Link key={m.rota} to={m.rota} className="modulo">
                <span className="icone"><Icone d={I[m.id]} /></span>
                <strong>{m.nome}</strong>
                <small>{m.desc}</small>
              </Link>
            ))}
          </div>
        </div>
      ))}
    </section>
  )
}
