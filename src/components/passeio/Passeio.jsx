import { useEffect, useRef, useState } from 'react'
import { criarMapa } from './mapa'
import { itens, posicoes } from '../../lib/retomada'
import { distancias, longe, tempo, meio } from '../../lib/passeio'
import { url } from './desenhos'
import { Passaporte, useCarimbos } from './Passaporte'
import { Missao } from '../museu/Museu'
import '../museu/museu.css'
import './passeio.css'

// Fotos em carrossel: passa com as setas, o teclado ou o dedo
function Album({ fotos, inicio, titulo, fechar }) {
  const [n, setN] = useState(inicio)
  const toque = useRef(0), caixa = useRef(null)
  const passar = (d) => setN((x) => (x + d + fotos.length) % fotos.length)
  useEffect(() => { caixa.current.focus() }, [])
  const f = fotos[n]
  return <div ref={caixa} className="ps-album" role="dialog" aria-modal="true" aria-label={`Fotos: ${titulo}`} tabIndex={-1}
    onClick={(e) => { if (e.target === e.currentTarget) fechar() }}
    onKeyDown={(e) => { if (e.key === 'Escape') fechar(); if (e.key === 'ArrowRight') passar(1); if (e.key === 'ArrowLeft') passar(-1) }}
    onTouchStart={(e) => { toque.current = e.touches[0].clientX }}
    onTouchEnd={(e) => { const d = e.changedTouches[0].clientX - toque.current; if (Math.abs(d) > 45) passar(d < 0 ? 1 : -1) }}>
    <button className="ps-x" onClick={fechar} aria-label="Fechar fotos">✖</button>
    <img key={f.src} className={f.antiga ? 'ps-antiga' : ''} crossOrigin={f.direta ? undefined : 'anonymous'} src={f.src} alt={`${titulo}: ${f.legenda}`} />
    <p><b>{f.legenda}</b> ({n + 1} de {fotos.length})<br /><small>{f.credito}</small></p>
    {fotos.length > 1 && <div className="ps-setas">
      <button onClick={() => passar(-1)} aria-label="Foto anterior">❮</button>
      <button onClick={() => passar(1)} aria-label="Próxima foto">❯</button>
    </div>}
  </div>
}

const ler = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(u); return r.json() })

const curto = (nome) => nome.split(' · ')[1]

// Entrada: pergaminho, mapa do Estado, cidade e só então a escolha do circuito. Na sessão do professor as missões
// são as do circuito da turma; os outros ficam como passeio livre. No teste, todos têm missões (nada é gravado).
export default function Passeio(props) {
  const { acervo, aluno, sair } = props
  const teste = !sair
  const [circuito, setCircuito] = useState(null)
  const [abriu, setAbriu] = useState(false)
  const [marcas, setMarcas] = useState({}) // teste: respostas de cada circuito
  const escolher = (c) => { setAbriu(true); setCircuito(c) }
  const vazio = '-'.repeat(10)
  let dados = props
  if (circuito !== null && teste) {
    const m = marcas[circuito] || { feitas: vazio, retomada: vazio }
    const anotar = (campo) => (i, certa) => setMarcas((x) => { const a = x[circuito] || { feitas: vazio, retomada: vazio }; return { ...x, [circuito]: { ...a, [campo]: a[campo].slice(0, i) + (certa ? '1' : '0') + a[campo].slice(i + 1) } } })
    dados = { ...props, aluno: { ...aluno, tri: circuito, ...m }, missoes: acervo.missoesDe(aluno.ano, circuito, aluno.semente),
      trilha: m.feitas.includes('-') ? [] : itens('passeio', aluno.ano, circuito, aluno.semente, m.feitas), responder: anotar('feitas'), retomar: anotar('retomada'),
      pendente: () => posicoes('passeio', aluno.ano, circuito, m.feitas).find((i) => m.retomada[i] === '-') }
  } else if (circuito !== null && circuito !== aluno.tri) {
    dados = { ...props, livre: true, aluno: { ...aluno, tri: circuito, feitas: vazio, retomada: vazio }, missoes: [], trilha: [] }
  }
  return <Mapa key={circuito ?? 'inicio'} {...dados} circuito={circuito} abriu={abriu} escolher={escolher} daTurma={teste ? null : aluno.tri} aoAbrir={() => setAbriu(true)} />
}

function Mapa({ acervo, aluno, missoes, trilha, msg, responder, retomar, pendente, sair, livre, circuito, abriu, escolher, daTurma, aoAbrir }) {
  const inicio = circuito === null // ainda no mapa do Estado, sem circuito escolhido
  const sala = acervo.salaDe(aluno.ano, inicio ? 1 : aluno.tri)
  const [escolha, setEscolha] = useState(null) // cidade com a lista de circuitos aberta
  const pontos = sala.obras.map(acervo.obraDe)
  const tela = useRef(null), mapa = useRef(null)
  const [erro, setErro] = useState(false)
  const [pronto, setPronto] = useState(false)
  const [aberto, setAberto] = useState(abriu)
  const [naCidade, setNaCidade] = useState(!inicio)
  const [ponto, setPonto] = useState(null) // índice do ponto com a ficha aberta
  const [passo, setPasso] = useState(null) // ponto em que a trilha está (null: ainda não começou)
  const [dist, setDist] = useState([]) // metros desde o ponto anterior
  const [meios, setMeios] = useState([]) // trechos de mar
  const [municipio, setMunicipio] = useState(null)
  const [album, setAlbum] = useState(null) // número da foto aberta
  const [pergunta, setPergunta] = useState(null)
  const [retomada, setRetomada] = useState(false)
  const feitas = aluno.feitas, certas = feitas.split('1').length - 1, fim = !feitas.includes('-')
  const falta = trilha.filter((m) => aluno.retomada[m.id - 1] === '-')
  const [carimbos, carimbar] = useCarimbos(aluno)
  const [passaporte, setPassaporte] = useState(false)
  useEffect(() => { if (ponto !== null && !inicio) carimbar(pontos[ponto].id) }, [ponto])
  const carimbados = pontos.filter((o) => carimbos[o.id]).length

  useEffect(() => {
    let saiu = false
    Promise.all([ler('/passeio/es.json'), ler(`/passeio/${sala.cenario}.json`)]).then(([es, cidade]) => {
      if (saiu) return
      const fundo = new Image(); fundo.src = '/passeio/es.webp'
      mapa.current = criarMapa(tela.current, { es, cidade, fundo, personagem: sala.cenario, nomes: pontos.map((p) => p.titulo) }, pontos.map((p) => p.desenho), { aoEntrar: inicio ? (nome) => { setMunicipio(null); setEscolha(nome) } : entrar, aoPonto: (i) => { setPonto(i); setPasso(i) }, aoVer: ver, aoMunicipio: setMunicipio })
      if (!inicio) mapa.current.ver('cidade')
      setDist(distancias(cidade))
      setMeios(cidade.poi.map((_, i) => meio(cidade, i - 1, i)))
      setPronto(true)
    }).catch(() => setErro(true))
    return () => { saiu = true; window.speechSynthesis?.cancel(); mapa.current?.fim() }
  }, [])

  // tela cheia: esconde a lista (a ficha do ponto continua aparecendo) e, onde o aparelho permite, tira as barras do navegador
  const [cheia, setCheia] = useState(() => Boolean(document.fullscreenElement))
  useEffect(() => {
    const saiu = () => { if (!document.fullscreenElement) setCheia(false) }
    document.addEventListener('fullscreenchange', saiu)
    return () => document.removeEventListener('fullscreenchange', saiu)
  }, [])
  function telaCheia() {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
    else if (!cheia) document.documentElement.requestFullscreen?.().catch(() => {})
    setCheia(!cheia)
    if (naCidade && ponto === null) setTimeout(() => mapa.current?.ver('cidade'), 400)
  }

  function fechar() { window.speechSynthesis?.cancel(); setAlbum(null); setPonto(null); setPergunta(null); setRetomada(false); setMunicipio(null) }
  function entrar() { fechar(); setNaCidade(true); mapa.current.ver('cidade') }
  function voltar() { fechar(); escolher(null) }
  function ir(i) { fechar(); setNaCidade(true); mapa.current.irPara(i) }
  function ver(i) { fechar(); setNaCidade(true); mapa.current.mostrar(i); setPonto(i) } // conhecer um local, sem andar
  const trilhar = () => ir(passo ?? 0)
  const rotulo = passo === null ? '▶ Começar a trilha' : `▶ Continuar a trilha (ponto ${passo + 1})`
  function aoMapa() { fechar(); mapa.current.ver('cidade') } // volta à vista de todos os pontos, sem mexer na trilha
  function ouvir(p) {
    const s = window.speechSynthesis; if (!s) return
    s.cancel(); const f = new SpeechSynthesisUtterance(`${p.titulo}. ${p.autor}. ${p.sobre} ${p.historia.join(' ')}`); f.lang = 'pt-BR'; s.speak(f)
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
    <div className={`ps ps-${sala.cenario.replace(/^anchieta/, 'guarapari').replace(/(-praias)-.*/, '$1')}${aberto ? ' ps-aberto' : ''}${inicio ? ' ps-inicio' : ''}${cheia ? ' ps-cheia' : ''}${ponto === null && !fim && !msg ? ' ps-sem-ficha' : ''}`}>
      <div className="ps-mapa">
        <canvas ref={tela} aria-label={naCidade ? `Mapa das ruas de ${sala.nome}` : 'Mapa do patrimônio capixaba'} />
        <div className="ps-zoom">
          <button className="ps-tela" onClick={telaCheia} aria-pressed={cheia} aria-label={cheia ? 'Sair da tela cheia' : 'Tela cheia'}>{cheia ? '✕' : '⛶'}<span> {cheia ? 'Sair da tela cheia' : 'Tela cheia'}</span></button>
          {cheia && naCidade && ponto === null && <button className="ps-tela" onClick={trilhar} aria-label={rotulo.slice(2)}>▶<span>{rotulo.slice(1)}</span></button>}
          <button onClick={() => mapa.current?.zoom(1.3)} aria-label="Aproximar">+</button>
          <button onClick={() => mapa.current?.zoom(1 / 1.3)} aria-label="Afastar">−</button>
        </div>
        {inicio && sair && aberto && <button className="ps-sair" onClick={sair}>Sair / próximo aluno</button>}
        {inicio && msg && <p className="ps-aviso ps-recado" role="status">{msg}</p>}
        {inicio && escolha && <div className="ps-escolha" role="dialog" aria-label={`Circuitos de ${escolha}`}>
          <b>{escolha}</b>
          <p>Escolha o circuito que você quer percorrer.</p>
          {[['Cultura e natureza', (n) => !n.includes('Praias')], ['Praias', (n) => n.includes('Praias')]].map(([grupo, do_grupo]) => <div key={grupo}>
            <h4>{grupo}</h4>
            {acervo.galerias.filter(([, n]) => n.startsWith(`${escolha} ·`) && do_grupo(n)).map(([c, n]) => <button key={c} onClick={() => escolher(c)}>{curto(n)}{c === daTurma && <small>Missões da sua turma</small>}</button>)}
          </div>)}
          <button onClick={() => setEscolha(null)}>← Mapa do Estado</button>
        </div>}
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
          {!inicio && <span>{curto(sala.nome)}</span>}
          <span>{aluno.aluno ? `${aluno.aluno} · ${aluno.turma} · ` : ''}{aluno.ano}º ano</span>
          <span className="ps-nota">{livre ? '🚶 Passeio livre' : `🏅 ${certas} de 10`}</span>
        </div>
        {msg && <p className="ps-aviso" role="status">{msg}</p>}
        {!p && <>
          <div className="ps-acao"><button onClick={voltar}>← Trocar de circuito</button></div>
          {naCidade && <div className="ps-acao"><button className="ps-forte" onClick={trilhar}>{rotulo}</button></div>}
          <nav className="ps-pontos" aria-label="Pontos do passeio">{pontos.map((o, i) => {
            const r = missoes.filter((m) => m.obra === o.id).map((m) => feitas[m.id - 1])
            return <button key={o.id} onClick={() => ver(i)}><img src={url(o.desenho)} alt="" /><span><b>{i + 1}. {o.titulo}</b>{dist[i] > 0 && <em className="ps-km">📏 {longe(dist[i])} do ponto {i} · {tempo(dist[i], meios[i])}</em>}<small>{carimbos[o.id] && <span className="ps-visto">🛂 </span>}{r.length ? r.map((f) => (f === '1' ? '●' : f === '0' ? '✕' : '○')).join(' ') : !livre && missoes.length > 0 && 'ponto para conhecer'}</small></span></button>
          })}</nav>
          <div className="ps-acao"><button onClick={() => setPassaporte(true)}>{carimbados === pontos.length ? '🎓 Ver meu certificado' : `🛂 Passaporte: ${carimbados} de ${pontos.length} carimbos`}</button></div>
          {fim && <div className="ps-fim"><b>🎉 Passeio concluído: {certas} de 10!</b>
            {trilha.length > 0 && (falta.length ? aluno.aberta && <button onClick={abrirRetomada}>🔁 Trilha de Retomada</button>
              : <span>🔁 Retomada concluída: {trilha.filter((m) => aluno.retomada[m.id - 1] === '1').length} de {trilha.length}.</span>)}</div>}
        </>}
        {p && !pergunta && <div className="ps-ficha">
          <button onClick={aoMapa}>← Voltar ao mapa</button>
          {p.fotos.length ? <>
            <button className="ps-capa-foto" onClick={() => setAlbum(0)} aria-label={`Abrir as fotos de ${p.titulo}`}>
              <img key={p.id} className={'ps-foto' + (p.fotos[0].antiga ? ' ps-antiga' : '')} crossOrigin={p.fotos[0].direta ? undefined : 'anonymous'} src={p.src} alt={p.titulo} onError={(e) => { e.currentTarget.src = url(p.desenho) }} />
              <span>📷 {p.fotos.length === 1 ? 'Ampliar' : `${p.fotos.length} fotos`}</span>
            </button>
            {p.fotos.length > 1 && <div className="ps-minis">{p.fotos.map((f, i) => <button key={f.src} onClick={() => setAlbum(i)} aria-label={`Foto ${i + 1}: ${f.legenda}`}><img className={f.antiga ? 'ps-antiga' : ''} crossOrigin={f.direta ? undefined : 'anonymous'} loading="lazy" src={f.src} alt="" /></button>)}</div>}
            <p><small>{p.credito}</small></p>
          </> : <>
            <img key={p.id} className="ps-foto" src={url(p.desenho)} alt={`Ilustração: ${p.titulo}`} />
            <p><small>Ilustração da DUCAI. Ainda não há foto de uso livre deste ponto.</small></p>
          </>}
          <p><b>{ponto + 1}. {p.titulo}</b><br /><i>{p.autor}</i></p>
          <p>{p.sobre}</p>
          {dist[ponto + 1] > 0 && <p className="ps-km">📏 Daqui até {pontos[ponto + 1].titulo}: cerca de {longe(dist[ponto + 1])} pelo caminho, {tempo(dist[ponto + 1], meios[ponto + 1])}.</p>}
          {!aluno.aberta && <p>Esta sessão está encerrada.</p>}
          {!livre && missoes.length > 0 && !doPonto.length && <p><small>Ponto para conhecer: aqui não há missão.</small></p>}
          <div className="ps-linha">
            {doPonto.map((m, i) => { const f = feitas[m.id - 1]; return <button key={m.id} className={f === '-' ? 'ps-forte' : ''} disabled={f !== '-' || !aluno.aberta} onClick={() => { window.speechSynthesis?.cancel(); setPergunta(m) }}>{f === '-' ? '❓' : f === '1' ? '✅' : '❌'} Missão {i + 1}</button> })}
            <button onClick={() => ouvir(p)}>🔊 Ouvir</button>
            {ponto === passo ? <>
              {ponto > 0 && <button onClick={() => ir(ponto - 1)}>⬅ Voltar</button>}
              {ponto < pontos.length - 1 && <button onClick={() => ir(ponto + 1)}>Seguir ➜</button>}
            </> : <button onClick={trilhar}>{passo === null ? '▶ Começar a trilha no ponto 1' : rotulo}</button>}
          </div>
          <h4>📜 A história</h4>
          {p.historia.map((t) => <p key={t}>{t}</p>)}
          <p><small>Fontes: {p.fonte}.</small></p>
          {p.links && <><h4>🔗 Veja também</h4>
            {p.links.map(([t, u]) => <p key={u}><a href={u} target="_blank" rel="noopener noreferrer">{t}</a></p>)}</>}
        </div>}
        {pergunta && <Missao key={(retomada ? 'r' : '') + pergunta.id} m={pergunta} retomada={retomada} ver="👁️ Ver o mapa"
          responder={(c) => (retomada ? retomar : responder)(pergunta.id - 1, c)}
          voltar={(feita) => { if (retomada) return feita ? abrirRetomada() : fechar(); setPergunta(null) }} />}
        <div className="ps-pe">
          {sair && <button onClick={sair}>Sair / próximo aluno</button>}
          <small>Mapa: © OpenStreetMap e Overture Maps · Relevo: Terrain Tiles · Municípios: IBGE · Desenhos: DUCAI</small>
        </div>
      </aside>

      {passaporte && <Passaporte acervo={acervo} aluno={aluno} carimbos={carimbos} circuito={circuito} fechar={() => setPassaporte(false)} />}

      {album !== null && p && <Album fotos={p.fotos} inicio={album} titulo={p.titulo} fechar={() => setAlbum(null)} />}

      {/* O pergaminho fechado, que se desenrola para os dois lados */}
      <div className="ps-capa" aria-hidden={aberto}>
        <div className="ps-folha ps-esq"><i /></div>
        <div className="ps-folha ps-dir"><i /></div>
        {!aberto && <div className="ps-selo">
          <small>DUCAI apresenta</small>
          <h1>Passeio pelo<br />Patrimônio Capixaba</h1>
          {erro ? <p role="alert">Não foi possível abrir o mapa. Confira a internet e recarregue a página.</p>
            : <button disabled={!pronto} onClick={() => { setAberto(true); aoAbrir() }} aria-label="Abrir o pergaminho"><span>{pronto ? 'ES' : '…'}</span></button>}
          <em>{pronto ? 'Toque no selo para abrir o pergaminho' : 'Preparando o mapa...'}</em>
        </div>}
      </div>
    </div>)
}
