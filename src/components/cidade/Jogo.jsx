import { useEffect, useMemo, useRef, useState } from 'react'
import { embaralhar, pontuar } from '../../lib/cidade'
import { NIVEIS } from '../../lib/cidadeNiveis'
import { criarMundo } from './mundo'
import { criarSom } from './som'
import './cidade.css'

// Jogo de um nível. "salvar" grava o avanço (aluno) e devolve o estado; sem ele é o teste do professor.
export default function Jogo({ nivel = 1, inicial, salvar, aoSair }) {
  const N = NIVEIS[nivel] || NIVEIS[1], PLACAS = N.placas
  const MISSOES = useMemo(() => N.missoes.map((m) => embaralhar(m)), [N])
  const caixa = useRef(null), mapa = useRef(null), metros = useRef(null), mundo = useRef(null), som = useRef(null)
  const [prog, setProg] = useState(() => ({ missoes: inicial?.missoes || {}, descobertas: inicial?.descobertas || [], lixo: inicial?.lixo || [] }))
  const [perto, setPerto] = useState(null)
  const [janela, setJanela] = useState({ tipo: 'inicio' })
  const [aviso, setAviso] = useState('')
  const [festa, setFesta] = useState(null)
  const [comSom, setComSom] = useState(true)
  const [qualidade, setQualidade] = useState(() => { try { return localStorage.getItem('ducai-cidade-qualidade') || 'auto' } catch { return 'auto' } })
  const [estado, setEstado] = useState(inicial)
  const [erro, setErro] = useState('')
  const pendente = useRef(null)
  const pontos = pontuar(prog.missoes, prog.descobertas, prog.lixo)
  const pausado = salvar && estado?.situacao === 'pausada', fim = salvar && estado?.situacao === 'encerrada'

  useEffect(() => {
    som.current = criarSom()
    return () => som.current.fechar()
  }, [])
  useEffect(() => {
    try {
      mundo.current = criarMundo(caixa.current, {
        qualidade, missoes: MISSOES, placas: PLACAS, travessia: nivel > 1,
        aoAproximar: setPerto,
        aoAlertar: (tipo) => { som.current.erro(); setAviso(tipo === 'faixa' ? 'Atenção! Atravesse pela faixa de pedestres (Código de Trânsito, art. 69).' : tipo === 'sinal' ? 'Atenção! O sinal está aberto para os carros. Espere eles pararem e atravesse pela faixa.' : 'Atenção! Você está na rua com um veículo se aproximando. Ele parou a tempo. Atravesse pela faixa, olhando o semáforo.') },
        aoQuadro: desenharMapa,
      })
    } catch { setErro('Este aparelho não conseguiu abrir o jogo em 3D. Tente outro navegador ou computador.') }
    return () => mundo.current?.destruir()
  }, [qualidade])
  useEffect(() => {
    mundo.current?.marcar('missao', Object.keys(prog.missoes).map(Number))
    mundo.current?.marcar('lixo', prog.lixo); mundo.current?.marcar('placa', prog.descobertas)
    mundo.current?.objetivo(MISSOES.find((x) => !prog.missoes[x.id])?.id ?? null)
  }, [prog, qualidade])
  useEffect(() => { if (!festa) return; const t = setTimeout(() => setFesta(null), 2600); return () => clearTimeout(t) }, [festa])
  useEffect(() => { mundo.current?.pausar(!!janela || pausado || fim) }, [janela, pausado, fim, qualidade])
  useEffect(() => { if (!aviso) return; const t = setTimeout(() => setAviso(''), 6000); return () => clearTimeout(t) }, [aviso])

  // Grava só quando algo acontece; a consulta periódica serve para pausar, continuar e encerrar
  async function gravar(dados) {
    if (!salvar) return
    const p = dados || pendente.current || {}
    const r = await salvar(p)
    if (r) { setEstado(r); if (pendente.current === p) pendente.current = null }
    else pendente.current = p
  }
  useEffect(() => { if (!salvar) return; const t = setInterval(() => gravar(), pausado ? 8000 : 30000); return () => clearInterval(t) }, [salvar, pausado])

  // Antes de sair, tenta enviar o que ficou pendente
  async function sair() { if (pendente.current) await gravar(); aoSair(!!pendente.current) }

  function desenharMapa(eu, alvos, distancia) {
    if (metros.current) metros.current.textContent = distancia == null ? '' : ` a\u00a0${Math.round(distancia)}\u00a0m`
    const c = mapa.current; if (!c) return
    const g = c.getContext('2d'), w = c.width, k = (v) => (v + 44) / 88 * w
    g.fillStyle = '#2f5233'; g.fillRect(0, 0, w, w); g.fillStyle = '#8b9099'; g.fillRect(0, k(-5), w, k(5) - k(-5)); g.fillRect(k(-5), 0, k(5) - k(-5), w)
    const proxima = alvos.filter((a) => a.tipo === 'missao' && !a.feito).sort((a, b) => a.id - b.id)[0]
    for (const a of alvos) { if (a.tipo !== 'missao') continue; g.fillStyle = a.feito ? '#22c55e' : '#ffb000'; g.beginPath(); g.arc(k(a.x), k(a.z), a === proxima ? 6 : 3.5, 0, 7); g.fill() }
    g.save(); g.translate(k(eu.x), k(eu.z)); g.rotate(-eu.yaw); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -7); g.lineTo(5, 6); g.lineTo(-5, 6); g.fill(); g.restore()
  }

  function somar(novo, dados) { const p = { ...prog, ...novo }; setProg(p); const junto = { ...pendente.current }; for (const [k, v] of Object.entries(dados)) junto[k] = Array.isArray(v) ? [...(junto[k] || []), ...v] : { ...junto[k], ...v }; pendente.current = junto; gravar(junto) }
  function interagir() {
    if (!perto || janela) return
    som.current.toque()
    if (perto.tipo === 'lixo') { if (!prog.lixo.includes(perto.id)) { somar({ lixo: [...prog.lixo, perto.id] }, { lixo: [perto.id] }); setAviso('♻️ Lixo recolhido! +10 pontos.') } return }
    if (perto.tipo === 'placa') { const nova = !prog.descobertas.includes(perto.id); if (nova) somar({ descobertas: [...prog.descobertas, perto.id] }, { descobertas: [perto.id] }); setJanela({ tipo: 'placa', id: perto.id, nova }); return }
    setJanela({ tipo: 'missao', id: perto.id, dica: false, escolha: prog.missoes[perto.id] ? MISSOES[perto.id - 1].ok : null, revisao: !!prog.missoes[perto.id] })
  }
  const agir = useRef(interagir); agir.current = interagir
  useEffect(() => {
    const t = (e) => { if (e.code === 'KeyE') agir.current(); if (e.code === 'Escape') setJanela((j) => j ? null : { tipo: 'menu' }) }
    window.addEventListener('keydown', t); return () => window.removeEventListener('keydown', t)
  }, [])

  function responder(i) {
    const m = MISSOES[janela.id - 1], certa = i === m.ok
    ;(certa ? som.current.acerto : som.current.erro)()
    setJanela({ ...janela, escolha: i })
    if (!prog.missoes[m.id]) {
      const r = { a: certa, d: janela.dica }, missoes = { ...prog.missoes, [m.id]: r }
      const ganho = pontuar(missoes, prog.descobertas, prog.lixo).total - pontos.total
      if (certa) { const medalha = pontos.concluidas === 0 ? 'Primeira Missão' : pontos.concluidas === 9 ? N.titulo : null; setFesta({ ganho, medalha }); if (medalha) setTimeout(() => som.current?.conquista(), 450) }
      somar({ missoes }, { missoes: { [m.id]: r } })
      setJanela({ ...janela, escolha: i, ganho })
    }
  }
  function continuar() {
    if (janela.tipo === 'missao' && !janela.revisao && janela.escolha != null && pontos.concluidas === 10) { som.current.conquista(); return setJanela({ tipo: 'fim' }) }
    setJanela(null)
  }

  // Controle de toque (andar)
  const alavanca = useRef(null)
  function mover(e) {
    if (!alavanca.current || !mundo.current) return
    const r = e.currentTarget.getBoundingClientRect(), x = (e.clientX - r.left - r.width / 2) / (r.width / 2), y = (e.clientY - r.top - r.height / 2) / (r.height / 2)
    mundo.current.eu.mx = Math.max(-1, Math.min(1, x)); mundo.current.eu.mz = Math.max(-1, Math.min(1, y))
    e.currentTarget.firstChild.style.transform = `translate(${mundo.current.eu.mx * 30}px, ${mundo.current.eu.mz * 30}px)`
  }
  function soltar(e) { alavanca.current = null; if (mundo.current) mundo.current.eu.mx = mundo.current.eu.mz = 0; e.currentTarget.firstChild.style.transform = '' }

  const m = janela?.tipo === 'missao' && MISSOES[janela.id - 1]
  const proxima = MISSOES.find((x) => !prog.missoes[x.id])
  const nomeAlvo = perto && (perto.tipo === 'missao' ? MISSOES[perto.id - 1].nome : perto.tipo === 'placa' ? 'Ler a placa' : 'Recolher o lixo')
  const conquistas = [pontos.concluidas > 0 && 'Primeira Missão', prog.lixo.length === 5 && 'Guardião da Limpeza', prog.descobertas.length === 10 && 'Explorador da Cidade', pontos.concluidas === 10 && N.titulo].filter(Boolean)
  const resumo = (
    <ul className="cc-resumo">
      <li>Decisões: <b>{pontos.decisoes}</b> de 600</li><li>Missões: <b>{pontos.feitas}</b> de 250</li>
      <li>Placas descobertas: <b>{pontos.exp}</b> de 100</li><li>Lixo recolhido: <b>{pontos.extra}</b> de 50</li>
    </ul>)
  const jornada = estado?.jornada && { ...estado.jornada, [nivel]: Math.max(estado.jornada[nivel] || 0, pontos.total) }
  const trilha = jornada && <><h3>Minha jornada: {Object.values(jornada).reduce((s, v) => s + v, 0)} de 5000</h3><ul className="cc-resumo">{[1, 2, 3, 4, 5].map((n) => <li key={n}>Nível {n}, {NIVEIS[n].nome}: <b>{jornada[n] ?? '—'}</b>{n === nivel && ' (atual)'}</li>)}</ul></>
  const ranking = estado?.ranking?.length > 0 && <><h3>Ranking da turma</h3><ol className="cc-ranking">{estado.ranking.map((r, i) => <li key={i}>{r.nome} <b>{r.pontos}</b></li>)}</ol></>

  return (
    <div className="cc-jogo">
      <div className="cc-tela" ref={caixa} />
      <div className="cc-topo">
        <div className="cc-placar"><b>{pontos.total}</b> pontos · {pontos.concluidas}/10 missões{estado?.aluno && <> · {estado.aluno}</>}
          <small>{proxima ? <>Objetivo: {proxima.id}. {proxima.nome} (siga a seta)<b ref={metros} /></> : 'Todas as missões concluídas! Procure placas e lixo.'}</small></div>
        {salvar && aoSair && <button onClick={sair} aria-label="Sair / próximo aluno">🚪 Sair</button>}
        <button onClick={() => { som.current.iniciar(); setJanela({ tipo: 'menu' }) }}>☰ Menu</button>
      </div>
      <canvas className="cc-mapa" ref={mapa} width="160" height="160" role="img" aria-label="Mapa da cidade" />
      {aviso && <p className="cc-aviso" role="alert">{aviso}</p>}
      {!janela && perto && <button className="cc-agir" onClick={interagir}>{nomeAlvo} <kbd>E</kbd></button>}
      <div className="cc-alavanca" aria-label="Andar" onPointerDown={(e) => { alavanca.current = e.pointerId; e.currentTarget.setPointerCapture(e.pointerId); mover(e) }} onPointerMove={(e) => alavanca.current === e.pointerId && mover(e)} onPointerUp={soltar} onPointerCancel={soltar}><i /></div>
      {(erro || janela || pausado || fim) && <div className="cc-fundo"><div className="cc-janela" role="dialog" aria-modal="true">
        {erro ? <><h2>Ops</h2><p>{erro}</p>{aoSair && <button onClick={aoSair}>Voltar</button>}</>
        : fim ? <><h2>Sessão encerrada</h2><p>Você fez <b>{pontos.total}</b> pontos. Obrigado por cuidar da cidade!</p>{resumo}{trilha}{ranking}</>
        : pausado ? <><h2>⏸️ Jogo pausado</h2><p>Aguarde o professor continuar.</p></>
        : janela.tipo === 'inicio' ? <>
          <h2>Nível {nivel}: {N.nome}</h2>
          <p>Tema: {N.tema}.</p>
          <p>Explore a cidade, encontre as <b>10 missões</b> (pontos laranja) e escolha o que fazer. Leia as placas <b>i</b> e recolha o lixo para somar mais pontos.</p>
          <p className="cc-controles">💻 Andar: <b>W A S D</b> ou setas · Olhar: arraste com o mouse · Interagir: <b>E</b><br />📱 Andar: círculo à esquerda · Olhar: arraste a tela · Interagir: toque no botão</p>
          <button autoFocus onClick={() => { som.current.iniciar(); setJanela(null) }}>Entrar na cidade</button></>
        : janela.tipo === 'menu' ? <>
          <h2>Menu</h2>{resumo}{trilha}{ranking}
          {estado?.posicao && <p>Sua posição na turma: <b>{estado.posicao}º</b></p>}
          {conquistas.length > 0 && <p>🏅 {conquistas.join(' · ')}</p>}
          <label><input type="checkbox" checked={comSom} onChange={(e) => { setComSom(e.target.checked); som.current.ligar(e.target.checked) }} /> Som</label>
          <label>Qualidade dos gráficos <select value={qualidade} onChange={(e) => { setQualidade(e.target.value); try { localStorage.setItem('ducai-cidade-qualidade', e.target.value) } catch { /* sem armazenamento */ } }}><option value="auto">Automática</option><option value="baixa">Econômica</option><option value="alta">Alta</option></select></label>
          <div className="cc-botoes"><button autoFocus onClick={() => setJanela(null)}>Continuar</button>{aoSair && <button className="cc-sec" onClick={salvar ? sair : () => aoSair()}>{salvar ? 'Sair / próximo aluno' : 'Sair do jogo'}</button>}</div></>
        : janela.tipo === 'placa' ? <>
          <h2>ℹ️ Você sabia?</h2><p>{PLACAS[janela.id - 1][2]}</p>{janela.nova && <p><b>+10 pontos</b></p>}
          <button autoFocus onClick={continuar}>Continuar</button></>
        : janela.tipo === 'fim' ? <>
          <h2>🏆 Nível {nivel} concluído!</h2>{nivel === 5 && <p><b>Você é Guardião da Cidade!</b></p>}<p><b>{pontos.total}</b> de 1000 pontos · {pontos.certas} decisões certas.</p>{resumo}
          <p>🏅 {conquistas.join(' · ')}</p>{trilha}{ranking}<button autoFocus onClick={continuar}>Continuar explorando</button></>
        : <>
          <h2>{m.icone} {m.id}. {m.nome}</h2><p>{m.texto}</p>
          {janela.escolha == null ? <>
            <div className="cc-opcoes">{m.opcoes.map((o, i) => <button key={i} onClick={() => responder(i)}>{o}</button>)}</div>
            {janela.dica ? <p className="cc-dica">💡 {m.dica}</p> : <button className="cc-sec" onClick={() => setJanela({ ...janela, dica: true })}>💡 Ver dica (vale 5 pontos a menos)</button>}
            <button className="cc-sec" onClick={() => setJanela(null)}>Voltar depois</button>
          </> : <>
            <p className={janela.escolha === m.ok ? 'cc-certo' : 'cc-errado'} role="status">{janela.revisao ? '✔️ Missão já respondida. A melhor atitude: ' + m.opcoes[m.ok] : janela.escolha === m.ok ? '✅ Boa escolha!' : '⚠️ Essa escolha não ajuda a cidade. Melhor seria: ' + m.opcoes[m.ok]}</p>
            {janela.ganho > 0 && <p className="cc-ganho">+{janela.ganho} pontos</p>}
            <p>{m.porque}</p><p className="cc-fonte">Fonte: {m.fonte}</p><button autoFocus onClick={continuar}>Continuar</button>
          </>}
        </>}
      </div></div>}
      {festa && <div className="cc-festa" role="status">
        {Array.from({ length: 28 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, background: ['#ffb000', '#22c55e', '#3b82f6', '#ef4444'][i % 4], animationDelay: `${(i % 7) * 0.08}s` }} />)}
        <p><b>+{festa.ganho} pontos!</b>{festa.medalha && <span>🏅 {festa.medalha}</span>}</p>
      </div>}
    </div>)
}
