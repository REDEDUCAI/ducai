import { useState } from 'react'
import { supabase } from '../lib/supabase'

// Fale conosco da página inicial: grava em contatos (rpc enviar_contato); o admin lê em Administração › Mensagens.
const ASSUNTOS = ['Quero conhecer a DUCAI', 'Implantar na minha rede ou escola', 'Dúvida de uso', 'Sugestão', 'Outro']
export default function FaleConosco() {
  const [f, setF] = useState({ nome: '', email: '', telefone: '', assunto: ASSUNTOS[0], mensagem: '' })
  const [aceite, setAceite] = useState(false)
  const [msg, setMsg] = useState('')
  const [envio, setEnvio] = useState(false)
  const m = (k) => (e) => setF({ ...f, [k]: e.target.value })
  async function enviar(e) {
    e.preventDefault()
    if (!aceite) return setMsg('Erro: marque a concordância com a Política de Privacidade.')
    setEnvio(true)
    const { error } = await supabase.rpc('enviar_contato', { p_nome: f.nome, p_email: f.email, p_telefone: f.telefone, p_assunto: f.assunto, p_mensagem: f.mensagem })
    setEnvio(false)
    if (error) return setMsg('Erro: ' + error.message)
    setMsg('Mensagem enviada. Responderemos pelo e-mail informado.'); setF({ ...f, mensagem: '' })
  }
  return (
    <form className="fale-conosco" onSubmit={enviar}>
      <div className="fc-linha">
        <label>Nome<input required value={f.nome} onChange={m('nome')} maxLength={120} /></label>
        <label>E-mail<input required type="email" value={f.email} onChange={m('email')} maxLength={160} /></label>
      </div>
      <div className="fc-linha">
        <label>Telefone (opcional)<input value={f.telefone} onChange={m('telefone')} maxLength={30} /></label>
        <label>Assunto<select value={f.assunto} onChange={m('assunto')}>{ASSUNTOS.map((a) => <option key={a}>{a}</option>)}</select></label>
      </div>
      <label>Mensagem<textarea required rows={4} value={f.mensagem} onChange={m('mensagem')} maxLength={3000} /></label>
      <label className="fc-aceite"><input type="checkbox" checked={aceite} onChange={(e) => setAceite(e.target.checked)} /> <span>Concordo que meus dados sejam usados só para responder a este contato (<a href="/privacidade">Política de Privacidade</a>).</span></label>
      <button className="lp2-btn" disabled={envio}>{envio ? 'Enviando...' : 'Enviar mensagem'}</button>
      {msg && <p className={msg.startsWith('Erro') ? 'aviso' : 'ok'}>{msg}</p>}
    </form>
  )
}
