import { Fragment, useState, useEffect, lazy, Suspense } from 'react'
import { MarcaDucai } from './lib/marca'
import { PendenciasProvider } from './lib/pendencias'
import Sino from './components/Sino'
import TermoLgpd from './components/TermoLgpd'
import { modoDe, podeAutonomo, temSala, semEscola, NIVEL_REDE, entrarEscolaRede } from './lib/modo'
import { SoPlano } from './lib/planos'
import { Routes, Route, Link, NavLink, Navigate, useLocation } from 'react-router-dom'
import { useSessao } from './lib/sessao'
import AvisosDoTopo from './components/AvisosGerais'
import { supabase } from './lib/supabase'
import FormCpf, { diasCpf } from './components/FormCpf'
import EntrarDemo from './components/EntrarDemo'
import { PedirCodigo } from './components/SegundaEtapa'
import { precisaCodigo } from './lib/segundaEtapa'
import { perguntar } from './lib/perguntar'
import { podeEncaminhar, recebeEncaminhamento } from './lib/encaminhar'
import { useFoto } from './lib/foto'


// Cada tela é baixada só quando é aberta. Se o site foi atualizado e a parte antiga sumiu, recarrega uma vez.
const carregar = (f) => lazy(() => f().catch((e) => { if (!sessionStorage.getItem('ducai-recarga')) { sessionStorage.setItem('ducai-recarga', '1'); location.reload() } throw e }))
const ParaAprovar = carregar(() => import('./pages/ParaAprovar'))
const Substituicao = carregar(() => import('./pages/Substituicao'))
const MinhasTurmas = carregar(() => import('./pages/MinhasTurmas'))
const Vinculo = carregar(() => import('./pages/Vinculo'))
const Mensagens = carregar(() => import('./pages/Mensagens'))
const Retaguarda = carregar(() => import('./pages/Retaguarda'))
const SetorAdministrativo = carregar(() => import('./pages/Retaguarda').then((m) => ({ default: m.SetorAdministrativo })))
const SetorRedes = carregar(() => import('./pages/Retaguarda').then((m) => ({ default: m.SetorRedes })))
const SetorSistema = carregar(() => import('./pages/Retaguarda').then((m) => ({ default: m.SetorSistema })))
// Setores da retaguarda: [página, nome no menu, telas que pertencem ao setor]
const SETORES = [
  ['/planos', 'Financeiro', ['/planos']],
  ['/administrativo', 'Administrativo', ['/administrativo', '/mensagens', '/avisos-gerais', '/revisar-questoes', '/registro-acoes', '/editar-termos']],
  ['/redes', 'Redes', ['/redes', '/rede', '/escolas', '/semed', '/ativacao', '/ano-letivo', '/regras-rede']],
  ['/contas-rede', 'Contas', ['/contas-rede', '/assinaturas', '/config-planos', '/usuarios']],
  ['/sistema', 'Sistema', ['/sistema']],
]
// Páginas de cada setor: viram sublinks no menu e o "voltar" no alto da página
const PAGINAS = {
  Administrativo: [['/mensagens', 'Fale conosco'], ['/avisos-gerais', 'Aviso geral'], ['/revisar-questoes', 'Questões para revisar'], ['/registro-acoes', 'Registro de ações'], ['/editar-termos', 'Termos de Uso']],
  Redes: [['/rede', 'Cadastro de redes'], ['/escolas', 'Escolas'], ['/semed', 'Equipe da rede'], ['/ativacao', 'Ativar rede e escolas'], ['/ano-letivo', 'Ano letivo'], ['/regras-rede', 'Regras da rede']],
}
const ROTAS_RETAGUARDA = ['/retaguarda', ...SETORES.flatMap((s) => s[2])]
const AcompanhamentoAvaliacoes = carregar(() => import('./pages/AcompanhamentoAvaliacoes'))
const Aprendizagem = carregar(() => import('./pages/Aprendizagem'))
const SalaOffline = carregar(() => import('./pages/SalaOffline'))
const Planner = carregar(() => import('./pages/Planner'))
const Agendamentos = carregar(() => import('./pages/Agendamentos'))
const Alunos = carregar(() => import('./pages/Alunos'))
const MeuPerfil = carregar(() => import('./pages/MeuPerfil'))
const IniciarTrimestre = carregar(() => import('./pages/IniciarTrimestre'))
const Professores = carregar(() => import('./pages/Professores'))
const Professor = carregar(() => import('./pages/Professor'))
const NovoProfessor = carregar(() => import('./pages/NovoProfessor'))
const Rede = carregar(() => import('./pages/Rede'))
const Login = carregar(() => import('./pages/Login'))
const Inicial = carregar(() => import('./pages/Inicial'))
const NovaSenha = carregar(() => import('./pages/NovaSenha'))
const Inicio = carregar(() => import('./pages/Inicio'))
const Turmas = carregar(() => import('./pages/Turmas'))
const Usuarios = carregar(() => import('./pages/Contas'))
const Escolas = carregar(() => import('./pages/Escolas'))
const Turma = carregar(() => import('./pages/Turma'))
const PlanoTrimestral = carregar(() => import('./pages/PlanoTrimestral'))
const PlanoSemanal = carregar(() => import('./pages/PlanoSemanal'))
const PlanoEnsinoPdf = carregar(() => import('./pages/PlanoEnsinoPdf'))
const Estrutura = carregar(() => import('./pages/Estrutura'))
const Acompanhamento = carregar(() => import('./pages/Acompanhamento'))
const Questoes = carregar(() => import('./pages/Questoes'))
const EditorProva = carregar(() => import('./pages/Provas'))
const ListaProvas = carregar(() => import('./pages/Provas').then((m) => ({ default: m.ListaProvas })))
const ProvaTurma = carregar(() => import('./pages/ProvaTurma'))
const ProvaImpressao = carregar(() => import('./pages/ProvaImpressao'))
const Nota10 = carregar(() => import('./pages/Nota10'))
const Encaminhamentos = carregar(() => import('./pages/Encaminhamentos'))
const Atividades = carregar(() => import('./pages/Atividades'))
const Indicadores = carregar(() => import('./pages/Indicadores'))
const Planos = carregar(() => import('./pages/Planos'))
const PaginaPlanos = carregar(() => import('./pages/Planos').then((m) => ({ default: m.PaginaPlanos })))
const TermosUso = carregar(() => import('./pages/TermosUso'))
const Boletim = carregar(() => import('./pages/Boletim'))
const PainelEscola = carregar(() => import('./pages/PainelEscola'))
const Pedagogos = carregar(() => import('./pages/Pedagogos'))
const Coordenadores = carregar(() => import('./pages/Coordenadores'))
const FichaAluno = carregar(() => import('./pages/FichaAluno'))
const Timbrado = carregar(() => import('./pages/Timbrado'))
const RegistroRapido = carregar(() => import('./pages/Nota10').then((m) => ({ default: m.RegistroRapido })))
const Guia = carregar(() => import('./pages/Guia'))
const ProfessorAutonomo = carregar(() => import('./pages/ProfessorAutonomo'))
const Precos = carregar(() => import('./pages/Precos'))
const Convite = carregar(() => import('./pages/Convite'))
const Privacidade = carregar(() => import('./pages/Privacidade'))
const Ranking = carregar(() => import('./pages/Ranking'))
const Responder = carregar(() => import('./pages/Responder'))
const RelatorioOcorrencias = carregar(() => import('./pages/RelatorioOcorrencias'))
const Frequencia = carregar(() => import('./pages/Frequencia'))
const Conteudos = carregar(() => import('./pages/Conteudos'))
const Notas = carregar(() => import('./pages/Notas'))
const Relatorios = carregar(() => import('./pages/Relatorios'))
const Panorama = carregar(() => import('./pages/Relatorios').then((m) => ({ default: m.Panorama })))
const ImprimirRelatorio = carregar(() => import('./pages/ImprimirRelatorio'))
const RequerimentoAvanco = carregar(() => import('./pages/RequerimentoAvanco'))
const BuscaAtiva = carregar(() => import('./pages/BuscaAtiva'))
const Semed = carregar(() => import('./pages/AdminRede').then((m) => ({ default: m.Semed })))
const Ativacao = carregar(() => import('./pages/AdminRede').then((m) => ({ default: m.Ativacao })))
const Matricula = carregar(() => import('./pages/Matricula'))
const Agenda = carregar(() => import('./pages/Agenda'))
const Virada = carregar(() => import('./pages/Virada'))
const NotasIniciais = carregar(() => import('./pages/NotasIniciais'))
const HabilidadesPendentes = carregar(() => import('./pages/RecursosRede').then((m) => ({ default: m.HabilidadesPendentes })))
const Conselho = carregar(() => import('./pages/RecursosRede').then((m) => ({ default: m.Conselho })))
const EducacaoEspecial = carregar(() => import('./pages/Pei'))
const AcompanhamentoTurma = carregar(() => import('./pages/RecursosRede').then((m) => ({ default: m.AcompanhamentoTurma })))
const PainelRede = carregar(() => import('./pages/RecursosRede').then((m) => ({ default: m.PainelRede })))
const RegrasRede = carregar(() => import('./pages/RecursosRede').then((m) => ({ default: m.RegrasRede })))
const MinhasPendencias = carregar(() => import('./pages/RecursosRede').then((m) => ({ default: m.MinhasPendencias })))
const HorarioTurmas = carregar(() => import('./pages/RecursosRede').then((m) => ({ default: m.HorarioTurmas })))
const Sala = carregar(() => import('./pages/Sala'))
const SalaAtividade = carregar(() => import('./pages/SalaAtividade'))
const SalaJogo = carregar(() => import('./pages/SalaJogo'))
const SalaTurma = carregar(() => import('./pages/SalaTurma'))
const SalaFerramentas = carregar(() => import('./pages/SalaFerramentas'))
const Cidade = carregar(() => import('./pages/Cidade'))
const CidadeJogo = carregar(() => import('./pages/CidadeJogo'))
const Feira = carregar(() => import('./pages/Feira'))
const FeiraJogo = carregar(() => import('./pages/FeiraJogo'))
const Expedicao = carregar(() => import('./pages/Expedicao'))
const ExpedicaoJogo = carregar(() => import('./pages/ExpedicaoJogo'))
const Documentos = carregar(() => import('./pages/Documentos'))
const Documento = carregar(() => import('./pages/Documento'))
const Jornada = carregar(() => import('./pages/Jornada'))
const Comunidade = carregar(() => import('./pages/Comunidade'))
const Biblioteca = carregar(() => import('./pages/Biblioteca'))
const AvisosGerais = carregar(() => import('./pages/Sistema').then((m) => ({ default: m.AvisosGerais })))
const RevisarQuestoes = carregar(() => import('./pages/Sistema').then((m) => ({ default: m.RevisarQuestoes })))
const RegistroAcoes = carregar(() => import('./pages/Sistema').then((m) => ({ default: m.RegistroAcoes })))
const EditarTermos = carregar(() => import('./pages/Sistema').then((m) => ({ default: m.EditarTermos })))
const AnoLetivo = carregar(() => import('./pages/AdminRede').then((m) => ({ default: m.AnoLetivo })))

const NOMES = { admin: 'Administrador', pedagogo: 'Pedagogo', professor: 'Professor', pendente: 'Aguardando autorização' }

export default function App() {
  const { sessao, perfil, recuperacao } = useSessao()
  const rota = useLocation().pathname
  const foto = useFoto(sessao?.user.id)
  // Regra: toda página abre (e reabre ao atualizar) no topo
  useEffect(() => { window.scrollTo(0, 0) }, [rota])
  // Ao trocar de página, o menu suspenso fecha (mesmo com o mouse ainda em cima); reabre quando o mouse sai dele
  useEffect(() => {
    document.activeElement?.blur?.()
    document.body.classList.add('menu-fechado')
    const solta = (e) => { if (!e.target.closest?.('.menu-sub')) document.body.classList.remove('menu-fechado') }
    document.addEventListener('pointerover', solta)
    return () => document.removeEventListener('pointerover', solta)
  }, [rota])
  const [menu, setMenu] = useState(false)
  const [recarga, setRecarga] = useState(0) // clicar na logo ou no item da tela já aberta busca os dados de novo
  if (rota === '/sala-offline') return <SalaOffline />
  // Jogo do aluno: público, entra só com o código da sessão
  if (rota.startsWith('/cidade/')) return <Suspense fallback={<p className="centro">Carregando a cidade...</p>}><CidadeJogo /></Suspense>
  if (rota.startsWith('/feira/') || rota.startsWith('/jornal/') || rota.startsWith('/maquina/') || rota.startsWith('/laboratorio/') || rota.startsWith('/museu/') || rota.startsWith('/brasil/') || rota.startsWith('/roteiro/') || rota.startsWith('/tipos/') || rota.startsWith('/passeio/')) return <Suspense fallback={<p className="centro">Carregando...</p>}><FeiraJogo /></Suspense>
  if (rota.startsWith('/expedicao/')) return <Suspense fallback={<p className="centro">Carregando o mapa...</p>}><ExpedicaoJogo /></Suspense>
  if (sessao === undefined) return <p className="centro">Carregando...</p>
  // Quem ativou a segunda etapa informa o código antes de tudo, inclusive antes de trocar a senha
  if (sessao && precisaCodigo(sessao)) return <PedirCodigo usuario={sessao.user} />
  if (sessao && (recuperacao || rota === '/nova-senha')) return <NovaSenha />
  // Página de apresentação sempre em "/"; área de trabalho em /areadetrabalho
  // Links dos e-mails (confirmação, convite, acesso) caem direto no login/área de trabalho, nunca na apresentação
  if (rota === '/' && /access_token|[?&]code=|type=(signup|invite|magiclink|email_change)|error_description/.test(location.hash + location.search)) return <Navigate to={sessao ? '/areadetrabalho' : '/entrar'} replace />
  if (rota === '/') return <Inicial logado={!!sessao} />
  if (rota.startsWith('/responder')) return <Responder />
  if (rota.startsWith('/ranking/')) return <Ranking />
  if (rota === '/professor') return <ProfessorAutonomo logado={!!sessao} />
  if (rota === '/privacidade') return <Privacidade />
  if (rota === '/precos') return <Precos logado={!!sessao} />
  if (rota === '/termos') return <TermosUso />
  if (rota === '/convite') return <Convite logado={!!sessao} />
  if (!sessao) return rota === '/entrar' ? <Login /> : <Navigate to="/entrar" replace />
  if (rota === '/entrar') return <Navigate to="/areadetrabalho" replace />
  if (!perfil) return <p className="centro">Carregando perfil...</p>

  if (perfil.erro) {
    return (
      <div className="cartao centro">
        <p>Não foi possível carregar seu perfil: {perfil.erro}</p>
        <button onClick={() => supabase.auth.signOut()}>Sair</button>
      </div>
    )
  }

  const dias = diasCpf(perfil)
  if (dias !== null && dias <= 0) {
    return (
      <div className="cartao centro bloqueio-cpf">
        <img src="/logo-assinatura.jpg" alt="DUCAI" className="logo-login" />
        <h2>Atualize seus dados para continuar utilizando a DUCAI</h2>
        <p>O prazo de 7 dias para informar CPF, data de nascimento e Estado terminou. Seu acesso fica bloqueado até completar os dados.</p>
        <FormCpf titulo="🔒 Completar meus dados" />
        <button onClick={() => supabase.auth.signOut()}>Sair</button>
      </div>
    )
  }

  const demo = perfil.papel === 'pendente'
  if (demo && !perfil.ativa?.demo) return <EntrarDemo />

  const autonomo = modoDe(perfil) === 'autonomo'
  // No modo autônomo a conta trabalha só como professor: sem administração, equipe da rede ou secretaria
  const admin = !autonomo && perfil.papel === 'admin'
  const semG = !autonomo && perfil.semedGestao
  const secr = !autonomo && perfil.secretaria
  // Equipe da rede que ainda não entrou em nenhuma escola: só as funções da rede
  const soRede = semEscola(perfil)
  const gestor = !autonomo && (admin || perfil.papel === 'pedagogo')
  // Retaguarda (manutenção da plataforma): o administrador entra por ela; "Ir para a escola" abre a área de trabalho de sempre
  if (admin && rota === '/areadetrabalho' && !sessionStorage.getItem('ducai-escola')) return <Navigate to="/retaguarda" replace />
  const retaguarda = admin && ROTAS_RETAGUARDA.some((r) => rota === r || rota.startsWith(r + '/'))
  const inicio = retaguarda ? '/retaguarda' : '/areadetrabalho'
  if (location.pathname.startsWith('/provas/imprimir/')) return <Routes><Route path="/provas/imprimir/:id" element={<ProvaImpressao />} /></Routes>
  if (location.pathname === '/requerimento-avanco') return <Suspense fallback={<p className="centro">Carregando...</p>}><RequerimentoAvanco /></Suspense>
  if (location.pathname.startsWith('/relatorios/imprimir')) return <Suspense fallback={<p className="centro">Carregando...</p>}><Routes><Route path="/relatorios/imprimir" element={<SoPlano recurso="boletim_pdf"><ImprimirRelatorio /></SoPlano>} /></Routes></Suspense>
  if (location.pathname.startsWith('/plano-de-ensino/')) return <Routes><Route path="/plano-de-ensino/:id" element={<PlanoEnsinoPdf />} /></Routes>
  const sub = (titulo, rotas, filhos) => (
    <div className={'menu-sub' + (rotas.some((r) => rota.startsWith(r)) ? ' ativo' : '')} tabIndex={0}>
      <span>{titulo} ▾</span>
      <div className="menu-itens">{filhos}</div>
    </div>
  )
  return (
    <PendenciasProvider perfil={perfil}>
      {!perfil.lgpd_aceite_em && <TermoLgpd />}
      {demo && <div className="faixa-demo">🧪 <b>Modo demonstração:</b> nada aqui é oficial e os dados são fictícios. Para trabalhar de verdade, {perfil.modo_trabalho === 'autonomo' && !perfil.cpf_mascara ? <>complete seus dados (<NavLink to="/meu-perfil">CPF, nascimento e Estado</NavLink>). A liberação é automática.</> : perfil.cpf_mascara ? 'aguarde a autorização do administrador.' : <>complete seus dados (<NavLink to="/meu-perfil">CPF</NavLink>) e aguarde a autorização.</>}</div>}
      <AvisosDoTopo />
      {admin && perfil.nivelRede && <div className="faixa-demo">🏫 Você está administrando <b>{perfil.escolas?.nome}</b>. Para sair, use ← Retaguarda.</div>}
      {perfil.arquivo && <div className="faixa-demo">📁 <b>Arquivo do ano letivo {perfil.ano}:</b> somente consulta. <a href="#" onClick={(e) => { e.preventDefault(); localStorage.removeItem('ducai-ano'); location.reload() }}>Voltar para {perfil.ano_ativo}</a></div>}
      {dias !== null && <div className="faixa-cpf">⚠️ Complete seus dados (CPF, nascimento e Estado): {dias === 1 ? 'falta 1 dia' : `faltam ${dias} dias`}. Depois disso o acesso será bloqueado. <NavLink to="/meu-perfil">Completar agora</NavLink></div>}
      <header className={perfil.nivelRede && !autonomo ? 'menu-rede' : undefined} onClick={(e) => {
        const a = e.target.closest('a')
        if (a && a.getAttribute('href') !== '#' && a.pathname === location.pathname) { setRecarga((n) => n + 1); window.scrollTo(0, 0) }
      }}>
        <NavLink to={inicio} className="logo-link" title={retaguarda ? 'Retaguarda' : 'Área de trabalho'}><img src="/logo-horizontal.jpg" alt="DUCAI" className="logo-topo" /></NavLink>
        <button className="hamburguer" onClick={() => setMenu(!menu)} aria-label="Abrir menu">☰</button>
        <nav className={menu ? 'aberto' : ''} onClick={(e) => e.target.tagName === 'A' && setMenu(false)}>
          {retaguarda ? <>
            <NavLink to="/retaguarda" end>Painel</NavLink>
            {SETORES.map(([para, nome, rotas]) => nome === 'Contas' ? <Fragment key={para}>{sub('Contas', rotas, <>
              <NavLink to="/contas-rede">Rede</NavLink>
              <NavLink to="/assinaturas" className={rota === '/assinaturas' && !location.search ? 'active' : ''}>Assinaturas</NavLink>
              {[['gratis', 'Plano Grátis'], ['pago', 'Plano Básico'], ['premium', 'Plano Premium']].map(([k, n]) =>
                <Link key={k} to={'/assinaturas?plano=' + k} className={'menu-filho' + (location.search === '?plano=' + k ? ' active' : '')}>{n}</Link>)}
              <NavLink to="/config-planos">Configuração dos planos</NavLink>
            </>)}</Fragment> : PAGINAS[nome] ? <Fragment key={para}>{sub(nome, rotas, <>
              <NavLink to={para}>Visão geral</NavLink>
              {PAGINAS[nome].map(([p, n]) => <NavLink key={p} to={p}>{n}</NavLink>)}
            </>)}</Fragment> : <NavLink key={para} to={para} className={rotas.some((r) => rota === r || rota.startsWith(r + '/')) ? 'active' : undefined}>{nome}</NavLink>)}
            <NavLink to="/areadetrabalho" className="botao ir-escola" onClick={() => sessionStorage.setItem('ducai-escola', '1')}>Ir para a escola →</NavLink>
          </> : <>
          <NavLink to="/areadetrabalho" end>Início</NavLink>
          {soRede ? <NavLink to="/painel-rede">Painel da rede</NavLink> : <>
          {autonomo ? sub('Diário', ['/frequencia', '/conteudos', '/notas', '/boletim', '/relatorios'], <>
            <NavLink to="/frequencia">Frequência</NavLink>
            <NavLink to="/conteudos">Conteúdos das aulas</NavLink>
            <NavLink to="/notas" end>Notas</NavLink>
            <NavLink to="/boletim">Boletim</NavLink>
            <NavLink to="/relatorios">Relatórios em PDF</NavLink>
          </>) : sub('Diário', ['/pendencias', '/frequencia', '/conteudos', '/notas', '/boletim'], <>
            <NavLink to="/pendencias">{gestor ? 'Resumo da semana' : 'Minhas pendências'}</NavLink>
            <NavLink to="/frequencia">Frequência</NavLink>
            <NavLink to="/conteudos">Conteúdos das aulas</NavLink>
            <NavLink to="/notas" end>Notas</NavLink>
            <NavLink to="/boletim">Emitir boletim</NavLink>
            {gestor && <NavLink to="/notas-iniciais">Notas e faltas externas</NavLink>}
          </>)}
          {sub('Planejamento', ['/plano-', '/planner', '/jornada', '/documentos', '/agenda', '/para-aprovar', '/substituicao', '/acompanhamento', '/habilidades-pendentes'], <>
            {(autonomo || perfil.papel === 'professor') && <NavLink to="/jornada">Minha Jornada</NavLink>}
            <NavLink to="/plano-semanal">Plano semanal</NavLink>
            <NavLink to="/plano-trimestral">Plano trimestral</NavLink>
            <NavLink to="/substituicao">Atividades de substituição</NavLink>
            <NavLink to="/planner">Planner</NavLink>
            {!autonomo && <NavLink to="/agenda">Agenda da turma</NavLink>}
            {gestor && <NavLink to="/para-aprovar">Planos para aprovar</NavLink>}
            {gestor && <NavLink to="/acompanhamento" end>Acompanhamento da aplicação</NavLink>}
            <NavLink to="/habilidades-pendentes">Habilidades não trabalhadas</NavLink>
            <NavLink to="/documentos">Documentos</NavLink>
          </>)}
          {sub('Avaliação', ['/questoes', '/provas'], <>
            <NavLink to="/provas" end>Provas</NavLink>
            <NavLink to="/questoes">Banco de questões</NavLink>
          </>)}
          {(autonomo || gestor || perfil.papel === 'professor') && <NavLink to="/aprendizagem">Aprendizagem</NavLink>}
          {temSala(perfil) && <NavLink to="/sala">DUCAI Sala</NavLink>}
          <NavLink to="/biblioteca">Biblioteca</NavLink>
          <NavLink to="/comunidade">Rede DUCAI</NavLink>
          {!autonomo && sub('Acompanhamento', ['/nota10', '/registro', '/encaminhamentos', '/acompanhamento-turma', '/acompanhamento-avaliacoes', '/busca-ativa', '/conselho', '/panorama', '/relatorios', '/painel-rede', '/painel-escola', '/indicadores'], <>
            <NavLink to="/nota10">Programa Nota 10</NavLink>
            <NavLink to="/registro">Registro rápido de conduta</NavLink>
            {gestor && <NavLink to="/acompanhamento-avaliacoes">Avaliações</NavLink>}
            {(gestor || secr || perfil.coordenacao) && <NavLink to="/busca-ativa">Busca Ativa</NavLink>}
            {(podeEncaminhar(perfil) || recebeEncaminhamento(perfil)) && <NavLink to="/encaminhamentos">{podeEncaminhar(perfil) ? 'Encaminhar aluno' : 'Encaminhamentos'}</NavLink>}
            <NavLink to="/acompanhamento-turma">Intervenções pedagógicas</NavLink>
            <NavLink to="/conselho">Conselho de classe</NavLink>
            <NavLink to="/panorama">Panorama das turmas</NavLink>
            <NavLink to="/relatorios">Central de relatórios</NavLink>
            <NavLink to="/indicadores">Indicadores da escola</NavLink>
            {(gestor || secr) && <NavLink to="/painel-escola">Painel da escola</NavLink>}
            {(admin || perfil.semed?.length > 0) && <NavLink to="/painel-rede">Painel da rede</NavLink>}
          </>)}
          {autonomo ? sub('Turmas', ['/minhas-turmas', '/atividades', '/indicadores', '/vinculo'], <>
            <NavLink to="/minhas-turmas">Minhas turmas</NavLink>
            <NavLink to="/atividades">Atividades e conquistas</NavLink>
            <NavLink to="/indicadores">Indicadores da escola</NavLink>
            <NavLink to="/vinculo">Minhas escolas</NavLink>
          </>) : sub('Escola', ['/turmas', '/atividades', '/horario', '/agendamentos', '/professores', '/alunos', '/estrutura', '/virada', '/matricula', '/requerimento-avanco', '/educacao-especial', '/timbrado', '/pedagogos', '/coordenadores'], <>
            <NavLink to="/turmas">Turmas</NavLink>
            {perfil.papel === 'professor' && <NavLink to="/atividades">Atividades e conquistas</NavLink>}
            <NavLink to="/alunos">Alunos</NavLink>
            <NavLink to="/horario">Horários</NavLink>
            <NavLink to="/agendamentos">Agendamentos</NavLink>
            {gestor && <NavLink to="/professores">Professores</NavLink>}
            {(gestor || secr) && <NavLink to="/pedagogos">Pedagogos</NavLink>}
            {(gestor || secr) && <NavLink to="/coordenadores">Coordenadores</NavLink>}
            <NavLink to="/estrutura">Estrutura da escola</NavLink>
            <NavLink to="/educacao-especial">Educação especial (PEI)</NavLink>
            {(admin || secr) && <NavLink to="/matricula">Nova matrícula</NavLink>}
            {(admin || secr) && <NavLink to="/requerimento-avanco">Emitir solicitação de avanço</NavLink>}
            {(admin || secr) && <NavLink to="/virada">Virada do ano letivo</NavLink>}
            {(admin || secr) && <NavLink to="/timbrado">Timbrado da escola</NavLink>}
          </>)}
          {(autonomo || podeAutonomo(perfil) || admin) && <NavLink to="/precos">Planos</NavLink>}
          {admin && <NavLink to="/retaguarda" className="botao ir-escola" onClick={async (e) => { sessionStorage.removeItem('ducai-escola'); if (perfil.nivelRede) { e.preventDefault(); await entrarEscolaRede(null); location.assign('/retaguarda') } }}>← Retaguarda</NavLink>}
          </>}
          {!admin && semG && sub(perfil.nivelRede ? 'Rede' : 'Administração', ['/semed', '/ativacao', '/ano-letivo', '/regras-rede'], <>
            <NavLink to="/semed">Equipe da rede</NavLink>
            <NavLink to="/ativacao">Ativar rede e escolas</NavLink>
            <NavLink to="/ano-letivo">Ano letivo</NavLink>
            <NavLink to="/regras-rede">Regras da rede (trimestres e pontos)</NavLink>
          </>)}
          </>}
        </nav>
        <Sino />
        {!demo && (autonomo || podeAutonomo(perfil) || perfil.nAcessos > 1 || perfil.semed?.length > 0) && <NavLink to="/vinculo" className="btn-vinculo" title={autonomo ? 'Trabalhando em: ' + (perfil.ativa?.nome || 'todas as minhas escolas') : 'Trabalhando na rede: ' + (perfil.escolas?.nome || '')}>⇄ TROCAR VÍNCULO</NavLink>}
        <div className="menu-sub usuario" tabIndex={0}>
          <span>{foto && <img className="foto mini" src={foto} alt="" />}{(perfil.nome || perfil.email).split(' ')[0]} · {autonomo ? 'Conta Pessoal' : perfil.nivelRede && !admin ? NIVEL_REDE[perfil.nivelRede] : soRede ? 'Equipe da rede' : NOMES[perfil.papel]} ▾</span>
          <div className="menu-itens direita">
            <NavLink to="/meu-perfil">Meu perfil</NavLink>
            <NavLink to="/guia">Guia rápido</NavLink>
            <a href="#" onClick={async (e) => { e.preventDefault(); const a = await perguntar(`Ano letivo para consultar (em uso: ${perfil.ano_ativo}):`, perfil.ano); if (a && /^\d{4}$/.test(a)) { if (Number(a) === perfil.ano_ativo) localStorage.removeItem('ducai-ano'); else localStorage.setItem('ducai-ano', a); location.reload() } }}>Ano letivo: {perfil.ano}</a>
            <a href="#" onClick={(e) => { e.preventDefault(); supabase.auth.signOut() }}>Sair</a>
          </div>
        </div>
      </header>
      <main key={recarga}>
        {retaguarda && SETORES.filter(([, nome]) => PAGINAS[nome]?.some(([p]) => p === rota)).map(([para, nome]) => <p key={para} className="voltar-setor"><Link to={para}>← {nome}</Link></p>)}
        <Suspense fallback={<p className="centro">Carregando...</p>}><Routes>
          <Route path="/areadetrabalho" element={<Inicio />} />
          {admin && <Route path="/retaguarda" element={<Retaguarda />} />}
          {admin && <Route path="/administrativo" element={<SetorAdministrativo />} />}
          {admin && <Route path="/redes" element={<SetorRedes />} />}
          {admin && <Route path="/sistema" element={<SetorSistema />} />}
          {admin && <Route path="/contas-rede" element={<Usuarios key="rede" vista="rede" />} />}
          {admin && <Route path="/assinaturas" element={<Usuarios key="assinaturas" vista="assinaturas" />} />}
          {!autonomo && <Route path="/turmas" element={<Turmas />} />}
          {(gestor || secr || perfil.coordenacao) && <Route path="/busca-ativa" element={<BuscaAtiva />} />}
          {admin && <Route path="/mensagens" element={<Mensagens />} />}
          {!autonomo && gestor && <Route path="/acompanhamento-avaliacoes" element={<AcompanhamentoAvaliacoes />} />}
          <Route path="/turmas/:id" element={<Turma />} />
          {!autonomo && <Route path="/agendamentos" element={<Agendamentos />} />}
          <Route path="/plano-trimestral" element={<PlanoTrimestral />} />
          <Route path="/plano-semanal" element={<PlanoSemanal />} />
          <Route path="/substituicao" element={<Substituicao />} />
          {!autonomo && <Route path="/estrutura" element={<Estrutura />} />}
          {gestor && <Route path="/professores" element={<Professores />} />}
          {(gestor || secr) && <Route path="/pedagogos" element={<Pedagogos />} />}
          {(gestor || secr) && <Route path="/coordenadores" element={<Coordenadores />} />}
          {gestor && <Route path="/professores/novo" element={<NovoProfessor />} />}
          {gestor && <Route path="/professores/ficha/:fichaId" element={<NovoProfessor />} />}
          {gestor && <Route path="/professores/:id" element={<Professor />} />}
          {gestor && <Route path="/iniciar-trimestre" element={<IniciarTrimestre />} />}
          {admin && <Route path="/rede" element={<Rede />} />}
          {admin && <Route path="/escolas" element={<Escolas />} />}
          {admin && <Route path="/usuarios" element={<Usuarios />} />}
          {admin && <Route path="/usuarios/:id" element={<Usuarios />} />}
          {gestor && <Route path="/para-aprovar" element={<ParaAprovar />} />}
          {gestor && <Route path="/acompanhamento" element={<Acompanhamento />} />}
          {!autonomo && <Route path="/alunos" element={<Alunos />} />}
          {!autonomo && <Route path="/alunos/:id" element={<FichaAluno />} />}
          <Route path="/minhas-turmas" element={<MinhasTurmas />} />
          <Route path="/minhas-escolas" element={<Navigate to="/vinculo" />} />
          <Route path="/vinculo" element={<Vinculo />} />
          <Route path="/questoes" element={<Questoes />} />
          <Route path="/provas" element={<ListaProvas />} />
          {/* Programa Nota 10 e registro de conduta existem só na escola (decisão do usuário, 22/12/2026) */}
          {!autonomo && <Route path="/nota10" element={<Nota10 />} />}
          <Route path="/frequencia" element={<Frequencia />} />
          <Route path="/conteudos" element={<Conteudos />} />
          <Route path="/notas" element={<Notas />} />
          <Route path="/boletim" element={<SoPlano recurso="boletim_pdf"><Boletim /></SoPlano>} />
          <Route path="/indicadores" element={<Indicadores />} />
          {autonomo ? <Route path="/atividades" element={<SoPlano recurso="conquistas"><Atividades /></SoPlano>} />
            : perfil.papel === 'professor' && <Route path="/atividades" element={<SoPlano recurso="conquistas"><Atividades /></SoPlano>} />}
          {admin && <Route path="/planos" element={<Planos />} />}
          {admin && <Route path="/config-planos" element={<PaginaPlanos />} />}
          {admin && <Route path="/termos" element={<TermosUso />} />}
          {admin && <Route path="/avisos-gerais" element={<AvisosGerais />} />}
          {admin && <Route path="/revisar-questoes" element={<RevisarQuestoes />} />}
          {admin && <Route path="/registro-acoes" element={<RegistroAcoes />} />}
          {admin && <Route path="/editar-termos" element={<EditarTermos />} />}
          {(admin || secr) && <Route path="/timbrado" element={<Timbrado />} />}
          {!autonomo && <Route path="/agenda" element={<Agenda />} />}
          {gestor && <Route path="/notas-iniciais" element={<NotasIniciais />} />}
          {(admin || secr) && <Route path="/matricula" element={<Matricula />} />}
          {(admin || secr) && <Route path="/virada" element={<Virada />} />}
          {!autonomo && <Route path="/panorama" element={<Panorama />} />}
          <Route path="/habilidades-pendentes" element={<HabilidadesPendentes />} />
          {!autonomo && <Route path="/conselho" element={<Conselho />} />}
          {!autonomo && <Route path="/pendencias" element={<MinhasPendencias />} />}
          {!autonomo && <Route path="/horario" element={<HorarioTurmas />} />}
          {!autonomo && <Route path="/educacao-especial" element={<EducacaoEspecial />} />}
          {!autonomo && <Route path="/acompanhamento-turma" element={<AcompanhamentoTurma />} />}
          {!autonomo && (admin || perfil.semed?.length > 0) && <Route path="/painel-rede" element={<PainelRede />} />}
          {!autonomo && (gestor || secr) && <Route path="/painel-escola" element={<PainelEscola />} />}
          {(admin || semG) && <Route path="/regras-rede" element={<RegrasRede />} />}
          {(admin || semG) && <Route path="/semed" element={<Semed />} />}
          {(admin || semG) && <Route path="/ativacao" element={<Ativacao />} />}
          {(admin || semG) && <Route path="/ano-letivo" element={<AnoLetivo />} />}
          <Route path="/relatorios" element={<SoPlano recurso="boletim_pdf"><Relatorios /></SoPlano>} />
          {!autonomo && <Route path="/relatorio-ocorrencias" element={<RelatorioOcorrencias />} />}
          {!autonomo && <Route path="/registro" element={<RegistroRapido />} />}
          {!autonomo && <Route path="/encaminhamentos" element={<Encaminhamentos />} />}
          {temSala(perfil) && <Route path="/sala" element={<Sala />} />}
          {temSala(perfil) && <Route path="/sala/turma" element={<SalaTurma />} />}
          {temSala(perfil) && <Route path="/sala/ferramentas" element={<SalaFerramentas />} />}
          {temSala(perfil) && <Route path="/sala/cidade" element={<Cidade />} />}
          {temSala(perfil) && <Route path="/sala/feira" element={<Feira />} />}
          {temSala(perfil) && <Route path="/sala/jornal" element={<Feira key="jornal" jogo="jornal" />} />}
          {temSala(perfil) && <Route path="/sala/maquina" element={<Feira key="maquina" jogo="maquina" />} />}
          {temSala(perfil) && <Route path="/sala/laboratorio" element={<Feira key="laboratorio" jogo="laboratorio" />} />}
          {temSala(perfil) && <Route path="/sala/museu" element={<Feira key="museu" jogo="museu" />} />}
          {temSala(perfil) && <Route path="/sala/brasil" element={<Feira key="brasil" jogo="brasil" />} />}
          {temSala(perfil) && <Route path="/sala/roteiro" element={<Feira key="roteiro" jogo="roteiro" />} />}
          {temSala(perfil) && <Route path="/sala/passeio" element={<Feira key="passeio" jogo="passeio" />} />}
          {temSala(perfil) && <Route path="/sala/tipos" element={<Feira key="tipos" jogo="tipos" />} />}
          {temSala(perfil) && <Route path="/sala/expedicao" element={<Expedicao />} />}
          {temSala(perfil) && <Route path="/sala/atividade/:id" element={<SalaAtividade />} />}
          {temSala(perfil) && <Route path="/sala/jogar/:id/:jogo" element={<SalaJogo />} />}
          <Route path="/biblioteca" element={<Biblioteca />} />
          <Route path="/biblioteca/:id" element={<Biblioteca />} />
          <Route path="/comunidade" element={<Comunidade />} />
          <Route path="/comunidade/:id" element={<Comunidade />} />
          <Route path="/provas/turma/:id" element={<ProvaTurma />} />
          <Route path="/provas/:id" element={<EditorProva />} />
          {/* Por enquanto só na Conta Pessoal; o banco já está pronto para a rede (professor do componente e pedagogo) */}
          {(autonomo || gestor || perfil.papel === 'professor') && <Route path="/aprendizagem" element={<Aprendizagem />} />}
          <Route path="/planner" element={<Planner />} />
          {/* Na rede, Documentos mostra só o que foi compartilhado com a pessoa (chega pelo sino ou pelo link) */}
          <Route path="/documentos" element={<Documentos />} />
          <Route path="/documentos/:id" element={<Documento />} />
          {(autonomo || perfil.papel === 'professor') && <Route path="/jornada" element={<Jornada />} />}
          <Route path="/guia" element={<Guia gestor={gestor} secretaria={secr} pessoal={autonomo} />} />
          <Route path="/meu-perfil" element={<MeuPerfil />} />
          <Route path="*" element={<Navigate to="/areadetrabalho" />} />
        </Routes></Suspense>
      </main>
      <MarcaDucai soImpressao />
      <footer className="rodape-app">
        <span className="rodape-marca"><b>DUCAI</b> · <i>Uma rede de inteligência humanizada para a educação.</i><small><b>Nossa missão:</b> planejar com intenção, avaliar para compreender e acompanhar cada estudante até a aprendizagem acontecer.</small></span>
        <span><a href="/privacidade">Política de Privacidade</a> · <a href="mailto:contato@ducai.com.br">contato@ducai.com.br</a> · © {new Date().getFullYear()} DUCAI</span>
      </footer>
    </PendenciasProvider>
  )
}
