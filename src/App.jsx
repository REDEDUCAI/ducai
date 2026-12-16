import IniciarTrimestre from './pages/IniciarTrimestre'
import Professores from './pages/Professores'
import Professor from './pages/Professor'
import NovoProfessor from './pages/NovoProfessor'
import Rede from './pages/Rede'
import { Routes, Route, NavLink, Navigate, useLocation } from 'react-router-dom'
import { useSessao } from './lib/sessao'
import { supabase } from './lib/supabase'
import Login from './pages/Login'
import Inicio from './pages/Inicio'
import Turmas from './pages/Turmas'
import Usuarios from './pages/Usuarios'
import Escolas from './pages/Escolas'
import Turma from './pages/Turma'
import PlanoTrimestral from './pages/PlanoTrimestral'
import PlanoSemanal from './pages/PlanoSemanal'
import PlanoEnsinoPdf from './pages/PlanoEnsinoPdf'

const NOMES = { admin: 'Administrador', pedagogo: 'Pedagogo', professor: 'Professor', pendente: 'Aguardando autorização' }

export default function App() {
  const { sessao, perfil } = useSessao()
  const rota = useLocation().pathname
  if (sessao === undefined) return <p className="centro">Carregando...</p>
  if (!sessao) return <Login />
  if (!perfil) return <p className="centro">Carregando perfil...</p>

  if (perfil.erro) {
    return (
      <div className="cartao centro">
        <p>Não foi possível carregar seu perfil: {perfil.erro}</p>
        <button onClick={() => supabase.auth.signOut()}>Sair</button>
      </div>
    )
  }

  if (perfil.papel === 'pendente') {
    return (
      <div className="cartao centro">
        <img src="/logo-assinatura.jpg" alt="DUCAI" className="logo-login" />
        <h2>Cadastro recebido</h2>
        <p>Seu acesso será liberado pelo administrador da plataforma.</p>
        <button onClick={() => supabase.auth.signOut()}>Sair</button>
      </div>
    )
  }

  const admin = perfil.papel === 'admin'
  const gestor = admin || perfil.papel === 'pedagogo'
  if (location.pathname.startsWith('/plano-de-ensino/')) return <Routes><Route path="/plano-de-ensino/:id" element={<PlanoEnsinoPdf />} /></Routes>
  return (
    <>
      <header>
        <img src="/logo-horizontal.jpg" alt="DUCAI" className="logo-topo" />
        <nav>
          <NavLink to="/">Início</NavLink>
          <NavLink to="/turmas">Turmas</NavLink>
          {gestor && <NavLink to="/professores">Professores</NavLink>}
          <div className={'menu-sub' + (['/plano-trimestral', '/plano-semanal'].includes(rota) ? ' ativo' : '')} tabIndex={0}>
            <span>Planos ▾</span>
            <div className="menu-itens">
              <NavLink to="/plano-trimestral">Plano trimestral</NavLink>
              <NavLink to="/plano-semanal">Plano semanal</NavLink>
            </div>
          </div>
          {admin && (
            <div className={'menu-sub' + (['/rede', '/escolas'].includes(rota) ? ' ativo' : '')} tabIndex={0}>
              <span>Rede ▾</span>
              <div className="menu-itens">
                <NavLink to="/rede">Configuração da rede</NavLink>
                <NavLink to="/escolas">Escolas</NavLink>
              </div>
            </div>
          )}
          {admin && <NavLink to="/usuarios">Usuários</NavLink>}
        </nav>
        <span className="usuario">{perfil.nome || perfil.email} · {NOMES[perfil.papel]}</span>
        <button onClick={() => supabase.auth.signOut()}>Sair</button>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<Inicio />} />
          <Route path="/turmas" element={<Turmas />} />
          <Route path="/turmas/:id" element={<Turma />} />
          <Route path="/plano-trimestral" element={<PlanoTrimestral />} />
          <Route path="/plano-semanal" element={<PlanoSemanal />} />
          {gestor && <Route path="/professores" element={<Professores />} />}
          {gestor && <Route path="/professores/novo" element={<NovoProfessor />} />}
          {gestor && <Route path="/professores/ficha/:fichaId" element={<NovoProfessor />} />}
          {gestor && <Route path="/professores/:id" element={<Professor />} />}
          {gestor && <Route path="/iniciar-trimestre" element={<IniciarTrimestre />} />}
          {admin && <Route path="/rede" element={<Rede />} />}
          {admin && <Route path="/escolas" element={<Escolas />} />}
          {admin && <Route path="/usuarios" element={<Usuarios />} />}
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </main>
    </>
  )
}
