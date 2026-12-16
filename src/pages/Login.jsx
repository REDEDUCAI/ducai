import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

export default function Login() {
  const [modo, setModo] = useState('entrar')
  const [f, setF] = useState({ nome: '', email: '', senha: '', funcao: '', escola: '', componentes: [] })
  const [escolas, setEscolas] = useState([])
  const [comps, setComps] = useState([])
  const [msg, setMsg] = useState('')
  const muda = (k) => (e) => setF({ ...f, [k]: e.target.value })

  useEffect(() => {
    if (modo !== 'criar' || escolas.length) return
    supabase.from('escolas').select('id,nome').order('nome').then(({ data }) => setEscolas(data || []))
    supabase.from('componentes').select('codigo,nome').order('nome').then(({ data }) => setComps(data || []))
  }, [modo])

  const marca = (cod) => setF({ ...f, componentes: f.componentes.includes(cod) ? f.componentes.filter((c) => c !== cod) : [...f.componentes, cod] })

  async function enviar(e) {
    e.preventDefault()
    setMsg('')
    if (modo === 'criar' && f.funcao === 'professor' && !f.componentes.length) return setMsg('Marque pelo menos um componente curricular.')
    const r = modo === 'entrar'
      ? await supabase.auth.signInWithPassword({ email: f.email, password: f.senha })
      : await supabase.auth.signUp({
          email: f.email, password: f.senha,
          options: { data: { nome: f.nome, funcao: f.funcao, escola: f.escola, componentes: f.funcao === 'professor' ? f.componentes : [] } },
        })
    if (r.error) setMsg('Não foi possível concluir: ' + r.error.message)
    else if (modo === 'criar') setMsg('Cadastro enviado. Confirme seu e-mail, se for pedido, e aguarde a autorização do administrador.')
  }

  return (
    <form className="cartao centro" onSubmit={enviar}>
      <img src="/logo-assinatura.jpg" alt="DUCAI: uma rede de inteligência humanizada para a educação" className="logo-login" />
      {modo === 'criar' && (
        <>
          <input placeholder="Nome completo" value={f.nome} onChange={muda('nome')} required />
          <select value={f.funcao} onChange={muda('funcao')} required>
            <option value="">Sua função</option>
            <option value="professor">Professor(a)</option>
            <option value="pedagogo">Pedagogo(a)</option>
          </select>
          <select value={f.escola} onChange={muda('escola')} required>
            <option value="">Sua escola</option>
            {escolas.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
          </select>
          {f.funcao === 'professor' && (
            <fieldset className="opcoes">
              <legend>Componentes curriculares que leciona</legend>
              {comps.map((c) => (
                <label key={c.codigo}><input type="checkbox" checked={f.componentes.includes(c.codigo)} onChange={() => marca(c.codigo)} /> {c.nome}</label>
              ))}
            </fieldset>
          )}
        </>
      )}
      <input type="email" placeholder="E-mail" value={f.email} onChange={muda('email')} required />
      <input type="password" placeholder="Senha (mínimo 8 caracteres)" minLength={8} value={f.senha} onChange={muda('senha')} required />
      <button type="submit">{modo === 'entrar' ? 'Entrar' : 'Enviar cadastro'}</button>
      <button type="button" className="link" onClick={() => { setModo(modo === 'entrar' ? 'criar' : 'entrar'); setMsg('') }}>
        {modo === 'entrar' ? 'Primeiro acesso? Cadastre-se' : 'Já tenho conta'}
      </button>
      {msg && <p className="aviso">{msg}</p>}
    </form>
  )
}
