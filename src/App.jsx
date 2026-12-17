import { useState } from 'react'
import { PendenciasProvider } from './lib/pendencias'
import Sino from './components/Sino'
import TermoLgpd from './components/TermoLgpd'
import ParaAprovar from './pages/ParaAprovar'
import MinhasTurmas from './pages/MinhasTurmas'
import Vinculo from './pages/Vinculo'
import Planner from './pages/Planner'
import { modoDe } from './lib/modo'
import Alunos from './pages/Alunos'
import MeuPerfil from './pages/MeuPerfil'
import IniciarTrimestre from './pages/IniciarTrimestre'
import Professores from './pages/Professores'
import Professor from './pages/Professor'
import NovoProfessor from './pages/NovoProfessor'
import Rede from './pages/Rede'
import { Routes, Route, NavLink, Navigate, useLocation } from 'react-router-dom'
import { useSessao } from './lib/sessao'
import { supabase } from './lib/supabase'
import Login from './pages/Login'
import Inicial from './pages/Inicial'
import NovaSenha from './pages/NovaSenha'
import Inicio from './pages/Inicio'
import Turmas from './pages/Turmas'
import Usuarios from './pages/Usuarios'
import Escolas from './pages/Escolas'
import Turma from './pages/Turma'
import PlanoTrimestral from './pages/PlanoTrimestral'
import PlanoSemanal from './pages/PlanoSemanal'
import PlanoEnsinoPdf from './pages/PlanoEnsinoPdf'
import FormCpf, { diasCpf } from './components/FormCpf'
import EntrarDemo from './components/EntrarDemo'
import Estrutura from './pages/Estrutura'
import Acompanhamento from './pages/Acompanhamento'
import Questoes from './pages/Questoes'
import EditorProva, { ListaProvas } from './pages/Provas'
import ProvaTurma from './pages/ProvaTurma'
import ProvaImpressao from './pages/ProvaImpressao'
import Nota10, { RegistroRapido } from './pages/Nota10'
import Responder from './pages/Responder'
import RelatorioOcorrencias from './pages/RelatorioOcorrencias'

const NOMES = { admin: 'Administrador', pedagogo: 'Pedagogo', professor: 'Professor', pendente: 'Aguardando autorização' }

export default function App() {
  const { sessao, perfil, recuperacao } = useSessao()
  const rota = useLocation().pathname
  const [menu, setMenu] = useState(false)
  if (sessao === undefined) return <p className="centro">Carregando...</p>
  if (sessao && (recuperacao || rota === '/nova-senha')) return <NovaSenha />
  // Página de apresentação sempre em "/"; área de trabalho em /areadetrabalho
  if (rota === '/') return <Inicial logado={!!sessao} />
  if (rota.startsWith('/responder')) return <Responder />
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

  const admin = perfil.papel === 'admin'
  const autonomo = modoDe(perfil) === 'autonomo'
  const gestor = !autonomo && (admin || perfil.papel === 'pedagogo')
  // Autônomo: a cada novo login, começa escolhendo a escola de trabalho
  if (autonomo && !demo && !sessionStorage.getItem('ducai-vinculo') && rota !== '/vinculo') { sessionStorage.setItem('ducai-vinculo', '1'); return <Navigate to="/vinculo" replace /> }
  if (location.pathname.startsWith('/provas/imprimir/')) return <Routes><Route path="/provas/imprimir/:id" element={<ProvaImpressao />} /></Routes>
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
      {demo && <div className="faixa-demo">🧪 <b>Modo demonstração:</b> nada aqui é oficial e os dados são fictícios. Para trabalhar de verdade, {perfil.cpf_mascara ? 'aguarde a autorização do administrador.' : <>complete seus dados (<NavLink to="/meu-perfil">CPF</NavLink>) e aguarde a autorização.</>}</div>}
      {dias !== null && <div className="faixa-cpf">⚠️ Complete seus dados (CPF, nascimento e Estado): {dias === 1 ? 'falta 1 dia' : `faltam ${dias} dias`}. Depois disso o acesso será bloqueado. <NavLink to="/meu-perfil">Completar agora</NavLink></div>}
      <header>
        <NavLink to="/" className="logo-link" title="Página inicial"><img src="/logo-horizontal.jpg" alt="DUCAI" className="logo-topo" /></NavLink>
        <button className="hamburguer" onClick={() => setMenu(!menu)} aria-label="Abrir menu">☰</button>
        <nav className={menu ? 'aberto' : ''} onClick={(e) => e.target.tagName === 'A' && setMenu(false)}>
          <NavLink to="/areadetrabalho" end>Início</NavLink>
          {autonomo ? sub('Minhas escolas', ['/vinculo', '/minhas-turmas'], <>
            <NavLink to="/vinculo">Minhas escolas</NavLink>
            <NavLink to="/minhas-turmas">Minhas turmas</NavLink>
          </>) : sub('Escola', ['/turmas', '/professores', '/alunos', '/estrutura'], <>
            <NavLink to="/turmas">Turmas</NavLink>
            {gestor && <NavLink to="/estrutura">Estrutura da escola</NavLink>}
            {gestor && <NavLink to="/professores">Professores</NavLink>}
            <NavLink to="/alunos">Alunos</NavLink>
          </>)}
          {sub('Planos', ['/plano-', '/para-aprovar', '/acompanhamento'], <>
            <NavLink to="/plano-trimestral">Plano trimestral</NavLink>
            <NavLink to="/plano-semanal">Plano semanal</NavLink>
            {gestor && <NavLink to="/para-aprovar">Para aprovar</NavLink>}
            {gestor && <NavLink to="/acompanhamento">Acompanhamento da aplicação</NavLink>}
          </>)}
          {sub('Avaliação', ['/questoes', '/provas'], <>
            <NavLink to="/provas" end>Provas</NavLink>
            <NavLink to="/questoes">Banco de questões</NavLink>
          </>)}
          <NavLink to="/nota10">🏆 Nota 10</NavLink>
          <NavLink to="/registro" title="Registro rápido de comportamento e ocorrência">⚡ Registro</NavLink>
          <NavLink to="/planner">Planner</NavLink>
          {admin && sub('Administração', ['/rede', '/escolas', '/usuarios'], <>
            <NavLink to="/rede">Rede</NavLink>
            <NavLink to="/escolas">Escolas</NavLink>
            <NavLink to="/usuarios">Usuários</NavLink>
          </>)}
        </nav>
        <Sino />
        {!demo && <NavLink to="/vinculo" className="btn-vinculo" title={autonomo ? 'Trabalhando em: ' + (perfil.ativa?.nome || 'todas as minhas escolas') : 'Trabalhando na rede: ' + (perfil.escolas?.nome || '')}>⇄ TROCAR VÍNCULO</NavLink>}
        <div className="menu-sub usuario" tabIndex={0}>
          <span>{(perfil.nome || perfil.email).split(' ')[0]} · {autonomo ? 'Autônomo' : NOMES[perfil.papel]} ▾</span>
          <div className="menu-itens direita">
            <NavLink to="/meu-perfil">Meu perfil</NavLink>
            <a href="#" onClick={(e) => { e.preventDefault(); sessionStorage.removeItem('ducai-vinculo'); supabase.auth.signOut() }}>Sair</a>
          </div>
        </div>
      </header>
      <main>
        <Routes>
          <Route path="/areadetrabalho" element={<Inicio />} />
          <Route path="/turmas" element={<Turmas />} />
          <Route path="/turmas/:id" element={<Turma />} />
          <Route path="/plano-trimestral" element={<PlanoTrimestral />} />
          <Route path="/plano-semanal" element={<PlanoSemanal />} />
          {gestor && <Route path="/estrutura" element={<Estrutura />} />}
          {gestor && <Route path="/professores" element={<Professores />} />}
          {gestor && <Route path="/professores/novo" element={<NovoProfessor />} />}
          {gestor && <Route path="/professores/ficha/:fichaId" element={<NovoProfessor />} />}
          {gestor && <Route path="/professores/:id" element={<Professor />} />}
          {gestor && <Route path="/iniciar-trimestre" element={<IniciarTrimestre />} />}
          {admin && <Route path="/rede" element={<Rede />} />}
          {admin && <Route path="/escolas" element={<Escolas />} />}
          {admin && <Route path="/usuarios" element={<Usuarios />} />}
          {gestor && <Route path="/para-aprovar" element={<ParaAprovar />} />}
          {gestor && <Route path="/acompanhamento" element={<Acompanhamento />} />}
          <Route path="/alunos" element={<Alunos />} />
          <Route path="/minhas-turmas" element={<MinhasTurmas />} />
          <Route path="/minhas-escolas" element={<Navigate to="/vinculo" />} />
          <Route path="/vinculo" element={<Vinculo />} />
          <Route path="/questoes" element={<Questoes />} />
          <Route path="/provas" element={<ListaProvas />} />
          <Route path="/nota10" element={<Nota10 />} />
          <Route path="/relatorio-ocorrencias" element={<RelatorioOcorrencias />} />
          <Route path="/registro" element={<RegistroRapido />} />
          <Route path="/provas/turma/:id" element={<ProvaTurma />} />
          <Route path="/provas/:id" element={<EditorProva />} />
          <Route path="/planner" element={<Planner />} />
          <Route path="/meu-perfil" element={<MeuPerfil />} />
          <Route path="*" element={<Navigate to="/areadetrabalho" />} />
        </Routes>
      </main>
    </PendenciasProvider>
  )
}
