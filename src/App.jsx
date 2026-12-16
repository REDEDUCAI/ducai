import { Routes, Route, NavLink, Navigate } from 'react-router-dom'
import { useSessao } from './lib/sessao'
import { supabase } from './lib/supabase'
import Login from './pages/Login'
import Inicio from './pages/Inicio'
import Turmas from './pages/Turmas'
import Usuarios from './pages/Usuarios'

const NOMES = { admin: 'Administrador', pedagogo: 'Pedagogo', professor: 'Professor', pendente: 'Aguardando liberação' }

export default function App() {
  const { sessao, perfil } = useSessao()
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
        <h2>Cadastro recebido</h2>
        <p>Seu acesso será liberado pelo pedagogo da escola.</p>
        <button onClick={() => supabase.auth.signOut()}>Sair</button>
      </div>
    )
  }

  const gestor = perfil.papel === 'pedagogo' || perfil.papel === 'admin'
  return (
    <>
      <header>
        <strong>DUCAI</strong>
        <nav>
          <NavLink to="/">Início</NavLink>
          <NavLink to="/turmas">Turmas</NavLink>
          {gestor && <NavLink to="/usuarios">Usuários</NavLink>}
        </nav>
        <span className="usuario">{perfil.nome || perfil.email} · {NOMES[perfil.papel]}</span>
        <button onClick={() => supabase.auth.signOut()}>Sair</button>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<Inicio />} />
          <Route path="/turmas" element={<Turmas />} />
          {gestor && <Route path="/usuarios" element={<Usuarios />} />}
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </main>
    </>
  )
}
