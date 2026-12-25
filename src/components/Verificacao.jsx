import { useState } from 'react'

// Depois do código: um toque em cada pergunta do cadastro. A conferência é no servidor.
export default function Verificacao({ perguntas, erro, enviar, voltar }) {
  const [respostas, setRespostas] = useState([])
  const p = perguntas[respostas.length] || perguntas[perguntas.length - 1]
  function responder(o) {
    const todas = [...respostas, o]
    if (todas.length < perguntas.length) return setRespostas(todas)
    setRespostas([]); enviar(todas)
  }
  return (
    <div className="verificacao">
      <div role="group" aria-label={p.q}>
        <p><small>Confirme que é você ({Math.min(respostas.length + 1, perguntas.length)} de {perguntas.length})</small></p>
        <h2>{p.q}</h2>
        {erro && <p role="alert">{erro}</p>}
        <div className="verificacao-opcoes">{p.opcoes.map((o) => <button type="button" key={o} onClick={() => responder(o)}>{o}</button>)}</div>
        <button type="button" className="verificacao-voltar" onClick={voltar}>Não sou eu</button>
      </div>
    </div>)
}
