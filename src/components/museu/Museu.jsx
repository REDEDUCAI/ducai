import { useEffect, useRef, useState } from 'react'
import { criarMundo, CENARIOS } from './mundo'
import { ligarSom, tocar, silencio, volume, acerto } from './som'
import './museu.css'
import { SOBRE_CENARIO } from './cenariosSobre'

// Convites para olhar melhor: ajudam a pensar sem dar a resposta
const OLHARES = [
  'Que cores aparecem mais? Elas passam calma, alegria ou tensão?',
  'Siga as linhas com o dedo. São retas, curvas, inclinadas?',
  'O que está perto de você e o que está longe? Como o artista mostrou isso?',
  'De onde vem a luz? O que ela destaca e o que fica na sombra?',
  'Se esta cena tivesse som, o que você ouviria primeiro?',
  'O que aconteceu um minuto antes desta cena? E o que vem depois?',
  'Escolha um detalhe pequeno. Por que será que ele está ali?',
  'Se você pudesse entrar, onde ficaria? Como seu corpo estaria?',
]

// Obras protegidas por direito autoral: homenageadas sem reprodução (Lei 9.610/98, art. 41)
const HOMENAGENS = [
  ['Tarsila do Amaral', '1886–1973', 'https://enciclopedia.itaucultural.org.br/pessoas/300-tarsila-do-amaral'],
  ['Candido Portinari', '1903–1962', 'https://www.portinari.org.br/'],
  ['Di Cavalcanti', '1897–1976', 'https://enciclopedia.itaucultural.org.br/pessoas/385-di-cavalcanti'],
  ['Anita Malfatti', '1889–1964', 'https://enciclopedia.itaucultural.org.br/pessoas/2349-anita-malfatti'],
]

// o que o cenário ensina
function Cenario({ nome }) {
  const [titulo, texto, olhe] = SOBRE_CENARIO[nome]
  return <div className="mu-cenario"><b>🌿 {titulo}</b><p>{texto}</p><p>👀 <i>{olhe}</i></p></div>
}

export default function Museu({ acervo, homenagem, aluno, missoes, trilha, msg, responder, retomar, pendente, sair }) {
  const { obraDe } = acervo
  const sala = acervo.salaDe(aluno.ano, aluno.tri)
  const obras = sala.obras.map(obraDe)
  const tela = useRef(null), mundo = useRef(null), arrasto = useRef(null)
  const [comecou, setComecou] = useState(false)
  const [sem3d, setSem3d] = useState(false)
  const [perto, setPerto] = useState(-1)
  const [dentro, setDentro] = useState(null) // obra em que o estudante entrou
  const [pergunta, setPergunta] = useState(null) // missão aberta
  const [retomada, setRetomada] = useState(false)
  const [som, setSom] = useState(true)
  const [lanterna, setLanterna] = useState(null)
  const [balao, setBalao] = useState('')
  const [aprender, setAprender] = useState(false)
  const [verCenario, setVerCenario] = useState(false)
  const feitas = aluno.feitas, certas = feitas.split('1').length - 1, fim = !feitas.includes('-')
  const falta = trilha.filter((m) => aluno.retomada[m.id - 1] === '-')

  useEffect(() => {
    try { mundo.current = criarMundo(tela.current, sala, obras, setPerto) } catch { setSem3d(true) }
    const tecla = (e) => {
      const t = { ArrowUp: 'f', w: 'f', ArrowDown: 't', s: 't', ArrowLeft: 'e', a: 'e', ArrowRight: 'd', d: 'd' }[e.key]
      if (t) { e.preventDefault(); mundo.current?.mover(t, e.type === 'keydown') }
    }
    addEventListener('keydown', tecla); addEventListener('keyup', tecla)
    return () => { removeEventListener('keydown', tecla); removeEventListener('keyup', tecla); silencio(); mundo.current?.fim() }
  }, [])
  useEffect(() => { if (fim && comecou) mundo.current?.concluir() }, [fim, comecou])

  function comecar() { ligarSom(); tocar(CENARIOS[sala.cenario][6]); setComecou(true) }
  function entrar(o) {
    ligarSom(); setDentro(o); setBalao(''); setAprender(!!o.sobre); setLanterna(null); setPergunta(null)
    mundo.current?.entrar(o); tocar(o.som)
  }
  function voltar() {
    setDentro(null); setPergunta(null); setLanterna(null); setBalao(''); setRetomada(false)
    mundo.current?.sair(); tocar(CENARIOS[sala.cenario][6])
  }
  function abrirRetomada() {
    const i = pendente()
    if (i === undefined) return voltar()
    const m = trilha.find((x) => x.id === i + 1)
    setRetomada(true); entrar(obraDe(m.obra)); setPergunta(m)
  }
  const apontar = (e) => {
    if (lanterna) setLanterna({ x: e.clientX, y: e.clientY })
    const a = arrasto.current
    if (!a) return
    mundo.current?.olhar(e.clientX - a.x, e.clientY - a.y)
    a.andou += Math.abs(e.clientX - a.x) + Math.abs(e.clientY - a.y); a.x = e.clientX; a.y = e.clientY
  }
  const soltar = (e) => { if (arrasto.current && arrasto.current.andou < 8) mundo.current?.tocarEm(e.clientX, e.clientY); arrasto.current = null }
  const segurar = (t) => ({ onPointerDown: (e) => { e.preventDefault(); mundo.current?.mover(t, true) }, onPointerUp: () => mundo.current?.mover(t, false), onPointerLeave: () => mundo.current?.mover(t, false), onPointerCancel: () => mundo.current?.mover(t, false), onContextMenu: (e) => e.preventDefault() })
  const doQuadro = dentro ? missoes.filter((m) => m.obra === dentro.id) : []

  return (
    <div className="mu">
      <canvas ref={tela} className="mu-tela" hidden={sem3d} aria-label={dentro ? `Dentro da obra ${dentro.titulo}` : sala.nome}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); arrasto.current = { x: e.clientX, y: e.clientY, andou: 0 }; if (lanterna) setLanterna({ x: e.clientX, y: e.clientY }) }}
        onPointerMove={apontar} onPointerUp={soltar} onPointerCancel={() => (arrasto.current = null)} onWheel={(e) => mundo.current?.zoom(e.deltaY < 0 ? 1.1 : .9)} />
      {sem3d && dentro && <img className="mu-plana" crossOrigin="anonymous" src={dentro.src} alt={dentro.titulo} />}
      {lanterna && <div className="mu-lanterna" style={{ '--x': lanterna.x + 'px', '--y': lanterna.y + 'px' }} />}

      <header className="mu-topo">
        <b>🏛️ {sala.nome}</b>
        <span>{aluno.aluno ? `${aluno.aluno} · ${aluno.turma} · ` : ''}{aluno.ano}º ano</span>
        <span>🎨 {certas} de 10</span>
        {comecou && !dentro && <button onClick={() => setVerCenario(!verCenario)} aria-expanded={verCenario}>🌿 Cenário</button>}
        <button onClick={() => { volume(!som); setSom(!som) }} aria-label={som ? 'Desligar o som' : 'Ligar o som'}>{som ? '🔊' : '🔇'}</button>
        {sair && <button onClick={sair}>Sair / próximo aluno</button>}
        {dentro && !pergunta && <div className="mu-ficha"><b>{dentro.titulo}</b><small>{dentro.autor}, {dentro.data} · {dentro.credito}</small></div>}
      </header>
      {msg && <p className="mu-msg" role="status">{msg}</p>}

      {verCenario && comecou && !dentro && <div className="mu-cartao mu-meio">
        <Cenario nome={sala.cenario} />
        <button className="mu-forte" onClick={() => setVerCenario(false)}>Voltar ao salão</button>
      </div>}

      {!comecou && <div className="mu-cartao mu-meio">
        <h1>{sala.nome}</h1>
        <Cenario nome={sala.cenario} />
        <ol className="mu-passos">
          <li>Toque em um dos números, embaixo, para ir até a obra.</li>
          <li>Toque em <b>✨ Entrar no quadro</b>.</li>
          <li>Observe a obra. Os <b>✨</b> dão ideias do que olhar (não precisa responder).</li>
          <li>Toque em <b>❓ Missão 1</b> e <b>❓ Missão 2</b> e escolha a resposta.</li>
          <li>Volte ao salão e siga para a próxima. São 10 missões.</li>
        </ol>
        <p><small>Arraste para olhar. Use as setas para andar, ou toque nos números para voar até a obra.</small></p>
        {homenagem && <details className="mu-homenagem"><summary>🕊️ Homenagem a artistas que não estão nas paredes</summary>
          <p><small>As obras deles ainda são protegidas por direito autoral (Lei 9.610/98, art. 41), por isso não são reproduzidas aqui. Conheça em fontes oficiais:</small></p>
          <ul>{HOMENAGENS.map(([nome, datas, link]) => <li key={nome}><a href={link} target="_blank" rel="noreferrer">{nome}</a> ({datas})</li>)}</ul>
        </details>}
        <button className="mu-forte" onClick={comecar}>✨ Abrir as portas</button>
      </div>}

      {comecou && !dentro && <>
        {!aluno.aberta && <p className="mu-msg">Esta sessão está encerrada.</p>}
        {fim && <div className="mu-fim">
          <b>🎉 Museu concluído: {certas} de 10!</b>
          {trilha.length > 0 && (falta.length ? aluno.aberta && <button className="mu-forte" onClick={abrirRetomada}>🔁 Trilha de Retomada: rever o que errei</button>
            : <span>🔁 Retomada concluída: {trilha.filter((m) => aluno.retomada[m.id - 1] === '1').length} de {trilha.length}.</span>)}
        </div>}
        {(perto >= 0 || sem3d) && !sem3d && <button className="mu-forte mu-entrar" onClick={() => entrar(obras[perto])}>✨ Entrar no quadro {perto + 1}</button>}
        {!sem3d && <div className="mu-andar">
          <button {...segurar('f')} aria-label="Andar para a frente">▲</button>
          <button {...segurar('e')} aria-label="Virar à esquerda">◀</button>
          <button {...segurar('t')} aria-label="Andar para trás">▼</button>
          <button {...segurar('d')} aria-label="Virar à direita">▶</button>
        </div>}
        <nav className="mu-obras" aria-label="Obras do salão">{obras.map((o, i) => {
          const r = missoes.filter((m) => m.obra === o.id).map((m) => feitas[m.id - 1])
          return <button key={o.id} onClick={() => (sem3d ? entrar(o) : mundo.current?.irPara(i))} title={o.titulo}>
            <img crossOrigin="anonymous" src={o.src} alt="" /><span>{i + 1} {!r.length ? '🖼️' : r.map((f) => (f === '1' ? '●' : f === '0' ? '✕' : '○')).join('')}</span></button>
        })}</nav>
      </>}

      {dentro && <>
        {!pergunta && <>
          {[[22, 34], [68, 27], [45, 62]].map(([x, y], i) => <button key={dentro.id + '-' + i} className="mu-pista" style={{ left: x + '%', top: y + '%', animationDelay: i + 's' }} aria-label="Pista para observar"
            onClick={() => setBalao(OLHARES[(sala.obras.indexOf(dentro.id) * 3 + i) % OLHARES.length])}>✨</button>)}
          {aprender && dentro.sobre && <p className="mu-balao mu-aprender" role="status" onClick={() => setAprender(false)}>📖 {dentro.sobre}<small>Toque aqui para fechar e ver a obra.</small></p>}
          {balao && !aprender && <p className="mu-balao" role="status" onClick={() => setBalao('')}>👀 {balao}<small>Só observe, não precisa responder. Toque aqui para fechar.</small></p>}
          <div className="mu-barra">
            <p className="mu-guia" role="status">{!doQuadro.length ? '🖼️ Obra para apreciar, sem missão.' : doQuadro.some((m) => feitas[m.id - 1] === '-') && aluno.aberta ? '👇 Observe a obra e toque em uma Missão para responder.' : '👇 Toque em ⬅ Salão e escolha outra obra.'}</p>
            <button onClick={voltar}>⬅ Salão</button>
            {doQuadro.map((m, i) => { const f = feitas[m.id - 1]; return <button key={m.id} className={f === '-' ? 'mu-forte' : ''} disabled={f !== '-' || !aluno.aberta} onClick={() => setPergunta(m)}>{f === '-' ? '❓' : f === '1' ? '✅' : '❌'} Missão {i + 1}</button> })}
            {dentro.sobre && <button onClick={() => setAprender(!aprender)}>📖 Aprender</button>}
            <button onClick={() => setLanterna(lanterna ? null : { x: innerWidth / 2, y: innerHeight / 2 })} aria-pressed={!!lanterna}>🔦 Lanterna</button>
            <button onClick={() => mundo.current?.zoom(1.35)} aria-label="Aproximar">🔍＋</button>
            <button onClick={() => mundo.current?.zoom(1 / 1.35)} aria-label="Afastar">🔍－</button>
          </div>
        </>}
        {pergunta && <Missao key={(retomada ? 'r' : '') + pergunta.id} m={pergunta} retomada={retomada}
          responder={(c) => { acerto(c); (retomada ? retomar : responder)(pergunta.id - 1, c) }}
          voltar={(feita) => { if (retomada) return feita ? abrirRetomada() : voltar(); setPergunta(null) }} />}
      </>}
    </div>)
}

export function Missao({ m, retomada, responder, voltar, ver = '👁️ Ver o quadro' }) {
  const [certa, setCerta] = useState(null)
  const [dica, setDica] = useState(false)
  const [espiar, setEspiar] = useState(false)
  if (espiar) return <div className="mu-barra"><button className="mu-forte" onClick={() => setEspiar(false)}>❓ Voltar à pergunta</button></div>
  return (
    <div className="mu-cartao mu-missao">
      {retomada && <small>🔁 Trilha de Retomada</small>}
      <p className="mu-pergunta">{m.pergunta}</p>
      {certa === null ? <>
        <div className="mu-opcoes">{m.opcoes.map((o) => <button key={o} onClick={() => { const c = o === m.ok; setCerta(c); responder(c) }}>{o}</button>)}</div>
        {dica && <p className="mu-dica" role="status">💡 {m.dica}</p>}
        <div className="mu-linha">
          <button onClick={() => setDica(true)} disabled={dica}>💡 Dica</button>
          <button onClick={() => setEspiar(true)}>{ver}</button>
          <button onClick={() => voltar(false)}>✖ Depois</button>
        </div>
      </> : <>
        <p className={certa ? 'mu-certo' : 'mu-errado'} role="status">{certa ? '🌟 Muito bem! ' : '🌀 Não foi dessa vez. '}{m.porque}</p>
        <button className="mu-forte" onClick={() => voltar(true)}>Continuar</button>
      </>}
    </div>)
}
