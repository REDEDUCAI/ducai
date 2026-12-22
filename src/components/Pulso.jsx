import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

// Pulso do Educador: uma pergunta voluntária por vez. O resultado aparece só somado e com 10 respostas ou mais.
const Resultado = ({ p }) => (
  <div className="pulso-res"><b>{p.texto}</b>{p.total ? <>{p.opcoes.map((o, i) => { const pct = Math.round((p.votos[i] / p.total) * 100); return <div key={o}><span>{o}</span><i><u style={{ width: pct + '%' }} /></i><small>{pct}%</small></div> })}<small className="dica">{p.total} respostas. É a opinião de quem respondeu, não uma pesquisa oficial.</small></> : <small className="dica">O resultado aparece a partir de 10 respostas.</small>}</div>
)
export default function Pulso() {
  const [l, setL] = useState([])
  const [fora, setFora] = useState(() => !!sessionStorage.getItem('ducai-pulso'))
  const [msg, setMsg] = useState('')
  const carregar = () => supabase.rpc('pulso_resultados').then(({ data }) => setL(data || []))
  useEffect(() => { carregar() }, [])
  const p = l.find((x) => !x.respondi), feitas = l.filter((x) => x.respondi)
  const responder = async (i) => { const { error } = await supabase.from('pulso_respostas').insert({ pergunta_id: p.id, opcao: i }); setMsg(error ? 'Não foi enviado: ' + error.message : 'Obrigado pela resposta!'); carregar() }
  if (!l.length || (fora && !feitas.length)) return null
  return (
    <div className="cartao">
      <h3>💬 Pulso do Educador</h3>
      {p && !fora && <><p><b>{p.texto}</b></p><div className="pulso-op">{p.opcoes.map((o, i) => <button key={o} className="link" onClick={() => responder(i + 1)}>{o}</button>)}</div>
        <p className="dica">Responder é opcional. A sua resposta não é mostrada a ninguém: só o total, a partir de 10 respostas.</p><button className="link" onClick={() => { sessionStorage.setItem('ducai-pulso', '1'); setFora(true) }}>Agora não</button></>}
      {msg && <p className="aviso" role="status">{msg}</p>}
      {feitas.length > 0 && <Resultado p={feitas[feitas.length - 1]} />}
    </div>
  )
}
// Observatório (administração): só totais, com a mesma regra das 10 respostas
export function PainelPulso() {
  const [l, setL] = useState([])
  useEffect(() => { supabase.rpc('pulso_resultados').then(({ data }) => setL(data || [])) }, [])
  return l.length > 0 && <div className="cartao"><h3>Observatório da jornada docente (Pulso do Educador)</h3>{l.map((p) => <Resultado key={p.id} p={p} />)}</div>
}
