import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { removerFoto } from '../lib/foto'
import { limparImagens } from '../lib/documentos'

// Exclusão pela própria pessoa (só Conta Pessoal; o banco recusa o que é da rede)
export default function ExcluirConta({ perfil }) {
  const [motivo, setMotivo] = useState(null)
  const [abrir, setAbrir] = useState(false)
  const [email, setEmail] = useState('')
  const [msg, setMsg] = useState('')
  const [indo, setIndo] = useState(false)
  useEffect(() => { supabase.rpc('motivo_sem_exclusao').then(({ data, error }) => { if (!error) setMotivo(data || '') }) }, [])
  async function excluir(e) {
    e.preventDefault(); setMsg(''); setIndo(true)
    const { data, error } = await supabase.functions.invoke('pagamentos', { body: { acao: 'excluir_minha_conta', email } })
    if (error) {
      const corpo = await error.context?.json?.().catch(() => null)
      setIndo(false); return setMsg(corpo?.erro || 'Não foi possível excluir a conta. Tente novamente.')
    }
    await removerFoto(perfil.id).catch(() => {})
    await limparImagens(true).catch(() => {})
    if (data?.falhas) window.alert('A conta foi excluída, mas a cobrança no cartão não foi cancelada. Cancele no Mercado Pago ou escreva para contato@ducai.com.br.')
    await supabase.auth.signOut({ scope: 'local' }); location.assign('/')
  }
  if (motivo === null || perfil.papel === 'admin') return null
  return (
    <div className="cartao">
      <h3>Excluir minha conta</h3>
      {motivo ? <p className="dica">{motivo}</p> : <>
        <p className="dica">Apaga de vez a sua conta, as turmas, os alunos, as provas, as notas e os documentos da Conta Pessoal. Não há como desfazer. Se quiser, baixe os seus dados antes, em Meu plano.</p>
        {!abrir ? <button className="link perigo" onClick={() => setAbrir(true)}>Quero excluir minha conta</button> : <form onSubmit={excluir}>
          <label className="campo">Para confirmar, digite o seu e-mail<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="off" /></label>
          <div className="abas"><button disabled={indo || email.trim().toLowerCase() !== perfil.email.toLowerCase()}>{indo ? 'Excluindo...' : 'Excluir definitivamente'}</button><button type="button" className="link" onClick={() => setAbrir(false)}>Cancelar</button></div>
        </form>}
      </>}
      {msg && <p className="aviso" role="status">{msg}</p>}
    </div>
  )
}
