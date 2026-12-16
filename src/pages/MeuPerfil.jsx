import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'

const NOMES = { admin: 'Administrador', pedagogo: 'Pedagogo', professor: 'Professor' }
const quando = (d) => d && new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).replace(',', ' às')

export default function MeuPerfil() {
  const { perfil, recarregarPerfil } = useSessao()
  const [nome, setNome] = useState(perfil.nome || '')
  const [msg, setMsg] = useState('')
  async function salvar(e) {
    e.preventDefault()
    const { error } = await supabase.from('perfis').update({ nome }).eq('id', perfil.id)
    setMsg(error ? 'Erro: ' + error.message : 'Nome atualizado.'); if (!error) recarregarPerfil()
  }
  async function trocarSenha() {
    const { error } = await supabase.auth.resetPasswordForEmail(perfil.email, { redirectTo: location.origin + '/nova-senha' })
    setMsg(error ? 'Erro: ' + error.message : `Enviamos um link para ${perfil.email} para você criar uma nova senha.`)
  }
  return (
    <section>
      <h2>Meu perfil</h2>
      <form className="cartao" onSubmit={salvar}>
        <label className="campo">Nome completo<input value={nome} onChange={(e) => setNome(e.target.value)} required /></label>
        <button>Salvar nome</button>
      </form>
      <div className="cartao ficha">
        <div><b>E-mail:</b> {perfil.email}</div>
        <div><b>Função:</b> {NOMES[perfil.papel]}</div>
        <div><b>Escola:</b> {perfil.escolas?.nome || '—'}</div>
        <div><b>Turno(s):</b> {(perfil.turnos || []).join(', ') || '—'}</div>
        <div><b>Termo de proteção de dados aceito em:</b> {quando(perfil.lgpd_aceite_em) || '—'}</div>
        <button className="link" onClick={trocarSenha}>Trocar minha senha</button>
      </div>
      {msg && <p className="aviso">{msg}</p>}
    </section>
  )
}
