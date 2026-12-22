import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { letrasDe, ImgQuestao } from '../lib/provas'
import { confirmar } from '../lib/perguntar'

// Prova online: o aluno entra com o código da prova dele (sem login), responde e envia. A correção é automática.
// Aceita o código digitado sem o hífen (os antigos têm sempre 8 caracteres e ficam como estão)
const comHifen = (c) => (c.length <= 7 ? c.replace(/^([A-Z]\d+[A-Z])([A-Z0-9]{2})$/, '$1-$2') : c)

// Código de prova já respondida: destaque vermelho no lugar do aviso comum
const Aviso = ({ msg }) => (/já foi enviada/.test(msg) ? <div className="resp-respondida" role="alert">A AVALIAÇÃO JÁ FOI RESPONDIDA</div> : <p className="aviso">{msg}</p>)

export default function Responder() {
  const [codigo, setCodigo] = useState(new URLSearchParams(location.search).get('c') || '')
  const [prova, setProva] = useState(null)
  const [resp, setResp] = useState([])
  const [textos, setTextos] = useState([])
  const [msg, setMsg] = useState('')
  const [enviada, setEnviada] = useState(false)
  const [ocupado, setOcupado] = useState(false)

  async function abrir(e) {
    e.preventDefault(); setMsg(''); setOcupado(true)
    const { data, error } = await supabase.rpc('prova_online_abrir', { p_codigo: comHifen(codigo) })
    setOcupado(false)
    if (error) return setMsg(error.message)
    setProva(data); setResp(Array(data.questoes.length).fill(null)); setTextos(Array(data.questoes.length).fill('')); window.scrollTo(0, 0)
  }
  async function enviar() {
    const faltam = resp.length - feitas
    if (!(await confirmar(faltam ? `Ainda há ${faltam} questão(ões) sem resposta. Enviar mesmo assim? Depois de enviar, não dá para mudar.` : 'Enviar a prova? Depois de enviar, não dá para mudar.', 'Enviar prova', 'Voltar'))) return
    setOcupado(true)
    const { error } = await supabase.rpc('prova_online_enviar', { p_codigo: comHifen(codigo), p_respostas: resp, p_textos: textos })
    setOcupado(false)
    if (error) return setMsg(error.message)
    setEnviada(true); window.scrollTo(0, 0)
  }
  const feitas = resp.filter((r, i) => r != null || (prova?.questoes[i].formato === 'aberta' && textos[i]?.trim())).length

  return (
    <div className="responder">
      <div className="resp-topo"><img src="/logo-transparente.png" alt="DUCAI" />
        <h1 aria-label="Responder prova online">{[...'RESPONDER PROVA ONLINE'].map((l, i) => <span key={i} aria-hidden="true">{l === ' ' ? '\u00a0' : l}</span>)}</h1></div>
      {enviada ? (
        <div className="cartao centro"><h2>✅ Prova enviada!</h2><p>Obrigado, {prova.aluno}. Suas respostas foram registradas e o professor já pode ver o resultado.</p></div>
      ) : !prova ? (
        <form className="cartao centro resp-codigo" onSubmit={abrir}>
          <h2>Digite o código da sua prova</h2>
          <p className="dica">O professor entrega o seu código (letras e números).</p>
          <input value={codigo} onChange={(e) => setCodigo(e.target.value.toUpperCase())} maxLength={8} placeholder="Ex.: M12S-K7" autoFocus required />
          <button disabled={ocupado}>Começar</button>
          {msg && <Aviso msg={msg} />}
        </form>
      ) : (
        <>
          <div className="cartao"><h2>{prova.titulo}</h2><p>{prova.componente} · Turma {prova.turma} · Aluno(a): <b>{prova.aluno}</b></p><p className="dica">Toque na alternativa escolhida em cada questão. No fim, toque em "Enviar prova".</p></div>
          <ol className="resp-qs">
            {prova.questoes.map((q, i) => (
              <li key={i} className="cartao">
                {q.adaptada && <span className="selo alerta">ADAPTADA</span>}
                {!/^\/itens\/encceja-20/.test(q.imagem || '') && <p style={{ whiteSpace: 'pre-line' }}>{q.enunciado}</p>}
                {q.imagem && <ImgQuestao className="q-img" src={q.imagem} />}
                {q.formato === 'aberta' ? <textarea rows={q.linhas || 5} maxLength={4000} value={textos[i]} placeholder="Escreva a sua resposta" onChange={(e) => { const v = [...textos]; v[i] = e.target.value; setTextos(v) }} />
                  : <div className="resp-alts">{q.alternativas.map((a, j) => (
                  <button key={j} type="button" className={resp[i] === j ? 'marcada' : ''} onClick={() => { const v = [...resp]; v[i] = j; setResp(v) }}><b>{letrasDe(q)[j]}</b> {a}</button>))}</div>}
              </li>
            ))}
          </ol>
          <div className="resp-rodape"><span>{feitas} de {resp.length} respondidas</span><button className="verde" disabled={ocupado} onClick={enviar}>Enviar prova</button></div>
          {msg && <Aviso msg={msg} />}
        </>
      )}
    </div>
  )
}
