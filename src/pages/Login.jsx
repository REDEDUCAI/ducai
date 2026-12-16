import { useState } from 'react'
import { supabase } from '../lib/supabase'

export default function Login() {
  const [modo, setModo] = useState('entrar')
  const [f, setF] = useState({ nome: '', email: '', senha: '' })
  const [msg, setMsg] = useState('')
  const muda = (k) => (e) => setF({ ...f, [k]: e.target.value })

  async function enviar(e) {
    e.preventDefault()
    setMsg('')
    const r = modo === 'entrar'
      ? await supabase.auth.signInWithPassword({ email: f.email, password: f.senha })
      : await supabase.auth.signUp({ email: f.email, password: f.senha, options: { data: { nome: f.nome } } })
    if (r.error) setMsg('Não foi possível concluir: ' + r.error.message)
    else if (modo === 'criar') setMsg('Cadastro feito. Confira seu e-mail para confirmar a conta, se for pedido.')
  }

  return (
    <form className="cartao centro" onSubmit={enviar}>
      <h1>DUCAI</h1>
      <p>Planejamento e acompanhamento pedagógico</p>
      {modo === 'criar' && <input placeholder="Nome completo" value={f.nome} onChange={muda('nome')} required />}
      <input type="email" placeholder="E-mail" value={f.email} onChange={muda('email')} required />
      <input type="password" placeholder="Senha (mínimo 8 caracteres)" minLength={8} value={f.senha} onChange={muda('senha')} required />
      <button type="submit">{modo === 'entrar' ? 'Entrar' : 'Criar conta'}</button>
      <button type="button" className="link" onClick={() => setModo(modo === 'entrar' ? 'criar' : 'entrar')}>
        {modo === 'entrar' ? 'Primeiro acesso? Criar conta' : 'Já tenho conta'}
      </button>
      {msg && <p className="aviso">{msg}</p>}
    </form>
  )
}
