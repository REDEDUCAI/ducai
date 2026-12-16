import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'

// Aberta pelo link do e-mail de recuperação de senha
export default function NovaSenha() {
  const { fimRecuperacao } = useSessao()
  const [s, setS] = useState({ a: '', b: '' })
  const [msg, setMsg] = useState('')
  const [ok, setOk] = useState(false)
  async function salvar(e) {
    e.preventDefault()
    if (s.a.length < 8) return setMsg('A senha precisa ter pelo menos 8 caracteres.')
    if (s.a !== s.b) return setMsg('As duas senhas não são iguais.')
    const { error } = await supabase.auth.updateUser({ password: s.a })
    if (error) return setMsg('Não foi possível salvar: ' + error.message)
    setOk(true); setMsg('Senha alterada com sucesso.')
  }
  return (
    <form className="cartao centro" onSubmit={salvar}>
      <img src="/logo-assinatura.jpg" alt="DUCAI" className="logo-login" />
      <h2>Criar nova senha</h2>
      {!ok && <>
        <input type="password" placeholder="Nova senha (mínimo 8 caracteres)" minLength={8} value={s.a} onChange={(e) => setS({ ...s, a: e.target.value })} required />
        <input type="password" placeholder="Repita a nova senha" minLength={8} value={s.b} onChange={(e) => setS({ ...s, b: e.target.value })} required />
        <button>Salvar nova senha</button>
      </>}
      {ok && <button type="button" onClick={() => { fimRecuperacao(); history.replaceState(null, '', '/'); location.reload() }}>Entrar na plataforma</button>}
      {msg && <p className="aviso">{msg}</p>}
    </form>
  )
}
