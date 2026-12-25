import { useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'

// Colaboração entre professores: publica uma cópia do material na Rede DUCAI (atividade da Sala ou plano)
export default function CompartilharNaRede({ tipo, id }) {
  const [aberto, setAberto] = useState(false)
  const [texto, setTexto] = useState('')
  const [ok, setOk] = useState(false)
  const [msg, setMsg] = useState('')
  const [feito, setFeito] = useState(null)
  const [indo, setIndo] = useState(false)
  async function enviar(e) {
    e.preventDefault(); setIndo(true); setMsg('')
    const { data, error } = await supabase.rpc('com_compartilhar', { p_tipo: tipo, p_id: id, p_texto: texto, p_autorizo: ok })
    setIndo(false)
    if (error) return setMsg(error.message)
    setFeito(data)
  }
  if (feito) return <p className="aviso" role="status">Compartilhado. <Link to={'/comunidade/' + feito}>Ver na Rede DUCAI</Link></p>
  if (!aberto) return <button type="button" className="link" onClick={() => setAberto(true)}>🤝 Compartilhar com professores</button>
  return (
    <form className="cartao rede-compartilhar" onSubmit={enviar}>
      <b>Compartilhar na Rede DUCAI</b>
      <small className="dica">Vai uma cópia só com o conteúdo pedagógico, sem turma, escola ou datas. O material vai para a Biblioteca com o seu nome, a sua foto do perfil (dá para ocultar na Rede DUCAI) e o seu selo. Outros usuários da DUCAI podem ver, baixar e usar.</small>
      <label className="campo">Recado para os colegas (opcional)<textarea rows={2} maxLength={1000} value={texto} onChange={(e) => setTexto(e.target.value)} /></label>
      <label><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} /> Conferi que não há nome ou dado de estudante e autorizo outros professores a usar este material.</label>
      {msg && <p className="aviso">{msg}{msg.startsWith('Entre na Rede') && <> <Link to="/comunidade">Entrar na Rede DUCAI</Link></>}</p>}
      <div className="linha"><button disabled={!ok || indo}>Compartilhar</button><button type="button" className="link" onClick={() => setAberto(false)}>Cancelar</button></div>
    </form>
  )
}
