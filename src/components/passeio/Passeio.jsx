import { useEffect, useRef, useState } from 'react'
import { criarMapa } from './mapa'
import { url } from './desenhos'
import { Missao } from '../museu/Museu'
import '../museu/museu.css'
import './passeio.css'

const ler = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(u); return r.json() })

export default function Passeio({ acervo, aluno, missoes, trilha, msg, responder, retomar, pendente, sair }) {
  const sala = acervo.salaDe(aluno.ano, aluno.tri)
  const pontos = sala.obras.map(acervo.obraDe)
  const tela = useRef(null), mapa = useRef(null)
  const [erro, setErro] = useState(false)
  const [pronto, setPronto] = useState(false)
  const [aberto, setAberto] = useState(false)
  const [naCidade, setNaCidade] = useState(false)
  const [ponto, setPonto] = useState(null) // índice do ponto com a ficha aberta
  const [municipio, setMunicipio] = useState(null)
  const [pergunta, setPergunta] = useState(null)
  const [retomada, setRetomada] = useState(false)
  const feitas = aluno.feitas, certas = feitas.split('1').length - 1, fim = !feitas.includes('-')
  const falta = trilha.filter((m) => aluno.retomada[m.id - 1] === '-')

  useEffect(() => {
    let saiu = false
    Promise.all([ler('/passeio/es.json'), ler(`/passeio/${sala.cenario}.json`)]).then(([es, cidade]) => {
      if (saiu) return
      const fundo = new Image(); fundo.src = '/passeio/es.webp'
      mapa.current = criarMapa(tela.current, { es, cidade, fundo }, pontos.map((p) => p.desenho), { aoEntrar: entrar, aoPonto: setPonto, aoMunicipio: setMunicipio })
      setPronto(true)
    }).catch(() => setErro(true))
    return () => { saiu = true; window.speechSynthesis?.cancel(); mapa.current?.fim() }
  }, [])

  function fechar() { window.speechSynthesis?.cancel(); setPonto(null); setPergunta(null); setRetomada(false); setMunicipio(null) }
  function entrar() { fechar(); setNaCidade(true); mapa.current.ver('cidade') }
  function voltar() { fechar(); setNaCidade(false); mapa.current.ver('es') }
  function ir(i) { fechar(); setNaCidade(true); mapa.current.irPara(i) }
  function ouvir(p) {
    const s = window.speechSynthesis; if (!s) return
    s.cancel(); const f = new SpeechSynthesisUtterance(`${p.titulo}. ${p.autor}. ${p.sobre}`); f.lang = 'pt-BR'; s.speak(f)
  }
  function abrirRetomada() {
    const i = pendente()
    if (i === undefined) return fechar()
    const m = trilha.find((x) => x.id === i + 1)
    setRetomada(true); setPonto(pontos.findIndex((p) => p.id === m.obra)); setPergunta(m)
  }
  const p = ponto === null ? null : pontos[ponto]
  const doPonto = p ? missoes.filter((m) => m.obra === p.id) : []

  return (
    <div className={'ps' + (aberto ? ' ps-aberto' : '')}>
      <div className="ps-mapa">
        <canvas ref={tela} aria-label={naCidade ? `Mapa das ruas de ${sala.nome}` : 'Mapa do patrimônio capixaba'} />
        <div className="ps-zoom">
          <button onClick={() => mapa.current?.zoom(1.3)} aria-label="Aproximar">+</button>
          <button onClick={() => mapa.current?.zoom(1 / 1.3)} aria-label="Afastar">−</button>
        </div>
        {municipio && !naCidade && <div className="ps-mun">
          <b>{municipio.n}</b>
          {municipio.t && <p><i>Tombados:</i> {municipio.t}</p>}
          {municipio.m && <p><i>Museus e espaços:</i> {municipio.m}</p>}
          {!municipio.t && !municipio.m && <p>Ainda não há ponto levantado em fonte estadual ou federal.</p>}
          <small>Passeio deste município em breve.</small>
          <button onClick={() => setMunicipio(null)}>Fechar</button>
        </div>}
      </div>

      <aside className="ps-lado">
        <div className="ps-titulo">
          <b>Passeio Capixaba</b>
          <span>{aluno.aluno ? `${aluno.aluno} · ${aluno.turma} · ` : ''}{aluno.ano}º ano</span>
          <span className="ps-nota">🏅 {certas} de 10</span>
        </div>
        {msg && <p className="ps-aviso" role="status">{msg}</p>}
        {!p && <>
          <div className="ps-acao">{naCidade ? <button onClick={voltar}>← Mapa do Estado</button> : <button className="ps-forte" onClick={entrar}>Entrar em {sala.nome}</button>}</div>
          <nav className="ps-pontos" aria-label="Pontos do passeio">{pontos.map((o, i) => {
            const r = missoes.filter((m) => m.obra === o.id).map((m) => feitas[m.id - 1])
            return <button key={o.id} onClick={() => ir(i)}><img src={url(o.desenho)} alt="" /><span><b>{i + 1}. {o.titulo}</b><small>{r.map((f) => (f === '1' ? '●' : f === '0' ? '✕' : '○')).join(' ')}</small></span></button>
          })}</nav>
          {fim && <div className="ps-fim"><b>🎉 Passeio concluído: {certas} de 10!</b>
            {trilha.length > 0 && (falta.length ? aluno.aberta && <button onClick={abrirRetomada}>🔁 Trilha de Retomada</button>
              : <span>🔁 Retomada concluída: {trilha.filter((m) => aluno.retomada[m.id - 1] === '1').length} de {trilha.length}.</span>)}</div>}
        </>}
        {p && !pergunta && <div className="ps-ficha">
          {p.src ? <img key={p.id} className="ps-foto" crossOrigin="anonymous" src={p.src} alt={p.titulo} onError={(e) => { e.currentTarget.src = url(p.desenho) }} />
            : <img key={p.id} className="ps-foto" src={url(p.desenho)} alt={`Ilustração: ${p.titulo}`} />}
          <p><b>{ponto + 1}. {p.titulo}</b><br /><i>{p.autor}</i></p>
          <p>{p.sobre}</p>
          {p.credito && <p><small>{p.credito}</small></p>}
          {!aluno.aberta && <p>Esta sessão está encerrada.</p>}
          <div className="ps-linha">
            {doPonto.map((m, i) => { const f = feitas[m.id - 1]; return <button key={m.id} className={f === '-' ? 'ps-forte' : ''} disabled={f !== '-' || !aluno.aberta} onClick={() => { window.speechSynthesis?.cancel(); setPergunta(m) }}>{f === '-' ? '❓' : f === '1' ? '✅' : '❌'} Missão {i + 1}</button> })}
            <button onClick={() => ouvir(p)}>🔊 Ouvir</button>
            {ponto < pontos.length - 1 && <button onClick={() => ir(ponto + 1)}>Seguir ➜</button>}
            <button onClick={fechar}>Fechar</button>
          </div>
        </div>}
        {pergunta && <Missao key={(retomada ? 'r' : '') + pergunta.id} m={pergunta} retomada={retomada} ver="👁️ Ver o mapa"
          responder={(c) => (retomada ? retomar : responder)(pergunta.id - 1, c)}
          voltar={(feita) => { if (retomada) return feita ? abrirRetomada() : fechar(); setPergunta(null) }} />}
        <div className="ps-pe">
          {sair && <button onClick={sair}>Sair / próximo aluno</button>}
          <small>Mapa: © OpenStreetMap e Overture Maps · Relevo: Terrain Tiles · Municípios: IBGE · Desenhos: DUCAI</small>
        </div>
      </aside>

      {/* O pergaminho fechado, que se desenrola para os dois lados */}
      <div className="ps-capa" aria-hidden={aberto}>
        <div className="ps-folha ps-esq"><i /></div>
        <div className="ps-folha ps-dir"><i /></div>
        {!aberto && <div className="ps-selo">
          <small>DUCAI apresenta</small>
          <h1>Passeio pelo<br />Patrimônio Capixaba</h1>
          {erro ? <p role="alert">Não foi possível abrir o mapa. Confira a internet e recarregue a página.</p>
            : <button disabled={!pronto} onClick={() => setAberto(true)} aria-label="Abrir o pergaminho"><span>{pronto ? 'ES' : '…'}</span></button>}
          <em>{pronto ? 'Toque no selo para abrir o pergaminho' : 'Preparando o mapa...'}</em>
        </div>}
      </div>
    </div>)
}
