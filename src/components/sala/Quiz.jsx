import { useEffect, useState } from 'react'
import { montarQuiz } from '../../lib/sala'
import { ImgQuestao, LETRAS } from '../../lib/provas'
import { PontoDaVez } from './placar'

export default function Quiz({ atividade, questoes, nivel, tempo, placar }) {
  const [lista, setLista] = useState(() => montarQuiz(atividade, questoes, nivel))
  const [i, setI] = useState(0)
  const [marcada, setMarcada] = useState(null)
  const [revelada, setRevelada] = useState(false)
  const [resta, setResta] = useState(tempo)
  const [pausa, setPausa] = useState(false)
  const [res, setRes] = useState([])
  const [inicio, setInicio] = useState(Date.now())
  const [fim, setFim] = useState(null)
  const q = lista[i]
  useEffect(() => { setResta(tempo) }, [i, tempo])
  useEffect(() => {
    if (!tempo || revelada || pausa || fim || resta <= 0) return
    const t = setTimeout(() => setResta(resta - 1), 1000); return () => clearTimeout(t)
  }, [resta, revelada, pausa, fim, tempo])
  const acertou = marcada != null && q?.alternativas[marcada].certa
  function proxima() {
    const l = [...res, acertou]
    setRes(l); setMarcada(null); setRevelada(false); setPausa(false); placar.proxima()
    if (i + 1 < lista.length) setI(i + 1); else setFim(Date.now())
  }
  const deNovo = () => { setLista(montarQuiz(atividade, questoes, nivel)); setI(0); setRes([]); setFim(null); setInicio(Date.now()); setResta(tempo) }
  if (fim) {
    const min = Math.round((fim - inicio) / 1000), certas = res.filter(Boolean).length, erradas = lista.filter((_, k) => !res[k])
    return (
      <div className="sl-jogo"><div className="sl-fim"><b className="ok">Fim do quiz!</b><p>{certas} de {lista.length} {lista.length === 1 ? 'resposta certa' : 'respostas certas'} · duração {Math.floor(min / 60)} min {min % 60} s</p><button className="sl-grande" onClick={deNovo}>Jogar de novo</button></div>
        {erradas.length > 0 && <div className="cartao"><h3>Para retomar com a turma</h3><ol className="sl-retomar">{erradas.map((x, k) => <li key={k}>{(x.texto || 'Questão com imagem').slice(0, 260)}{(x.texto || '').length > 260 && '…'}<br /><b>Resposta: {x.alternativas.find((a) => a.certa).texto}</b></li>)}</ol></div>}</div>)
  }
  return (
    <div className="sl-jogo">
      <div className="linha sl-entre"><b>Pergunta {i + 1} de {lista.length}</b>
        {tempo > 0 && <span className="linha sl-tempo"><strong className={resta <= 5 ? 'pouco' : ''} role="timer">{resta > 0 ? `⏱ ${resta} s` : 'Tempo esgotado!'}</strong>{!revelada && resta > 0 && <button className="link" onClick={() => setPausa(!pausa)}>{pausa ? '▶ Continuar' : '⏸ Pausar'}</button>}</span>}</div>
      {q.texto && <p className={'sl-pergunta' + (q.texto.length > 280 ? ' longa' : '')}>{q.texto}</p>}
      {q.imagem && <ImgQuestao className="q-img" src={q.imagem} />}
      <div className="sl-alts">{q.alternativas.map((a, k) => <button key={k} disabled={revelada} className={(revelada && a.certa ? 'certa' : revelada && k === marcada ? 'errada' : k === marcada ? 'sel' : '')} onClick={() => setMarcada(k)}><b>{LETRAS[k]}</b> {a.texto}{revelada && a.certa && ' ✓'}</button>)}</div>
      <div className="linha sl-centro">
        {!revelada ? <button className="sl-grande" onClick={() => setRevelada(true)}>Mostrar a resposta</button> : <>
          {acertou && <PontoDaVez key={i} placar={placar} />}
          <button className="link" onClick={() => { setRevelada(false); setMarcada(null); setResta(tempo) }}>Reabrir a pergunta</button>
          <button className="sl-grande" onClick={proxima}>{i + 1 < lista.length ? 'Próxima pergunta ›' : 'Ver o resultado'}</button></>}
      </div>
      {q.fonte && <p className="dica">Fonte: {q.fonte}</p>}
    </div>
  )
}
