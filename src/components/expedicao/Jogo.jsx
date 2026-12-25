import { useMemo, useState } from 'react'
import { embaralhar, km, missoesDe, pontuar } from '../../lib/expedicao'
import Mapa from './Mapa'
import Caca, { CACA_PADRAO } from './Caca'
import MinhaCidade from './MinhaCidade'
import Revisao from './Revisao'
import { itensExpedicao } from '../../lib/retomada'

const LUGARES = [['Guarapari', [-40.4997, -20.6713], 12], ['Espírito Santo', [-40.6, -19.6], 6.5], ['Brasil', [-53, -14], 3.2], ['Mundo', [0, 10], 1]]
const PERFIS = { P1: 'M0 60 C30 55 45 10 60 8 C75 10 90 55 120 60', P2: 'M0 60 C8 40 18 8 32 8 C55 10 85 48 120 60', P3: 'M0 60 C35 48 65 10 88 8 C102 8 112 40 120 60', P4: 'M0 60 C15 8 30 8 45 40 C60 55 75 8 90 12 C105 20 112 50 120 60' }
const Perfil = ({ d }) => <svg viewBox="0 0 120 64" width="120" height="64" aria-hidden="true"><path d={d + ' Z'} fill="#c9a36a" stroke="#5c4320" strokeWidth="2" /></svg>
// Curvas de nível: juntas do lado A (subida forte), afastadas do lado B
const Curvas = () => <svg viewBox="0 0 300 180" className="ex-curvas" role="img" aria-label="Curvas de nível de um morro fictício, com os pontos A à esquerda e B à direita">
  {[[140, 120, 80], [126, 97, 65], [112, 74, 50], [98, 51, 35], [84, 28, 20]].map(([cx, rx, ry]) => <ellipse key={rx} cx={cx} cy="90" rx={rx} ry={ry} fill="none" stroke="#8a5a2b" strokeWidth="2" />)}
  <path d="M8 90H272" stroke="#c1121f" strokeWidth="2" strokeDasharray="6 4" /><text x="4" y="82">A</text><text x="268" y="82">B</text></svg>

// salvar(id, {a, d}) grava; missoes = o que já foi respondido
export default function Jogo({ ano, tri, missoes, salvar, pausado, caca, extras = {}, gravar }) {
  const MISSOES = useMemo(() => missoesDe(ano, tri), [ano, tri])
  const [aba, setAba] = useState('missoes')
  const [retomando, setRetomando] = useState(false)
  const proxima = MISSOES.find((m) => !missoes[m.id])
  const [id, setId] = useState(proxima?.id || null)
  const m = MISSOES.find((x) => x.id === id)
  return (
    <div className="ex-jogo">
      <nav className="ex-abas">
        <button className={aba === 'missoes' ? 'ativo' : ''} onClick={() => setAba('missoes')}>Missões</button>
        <button className={aba === 'explorar' ? 'ativo' : ''} onClick={() => setAba('explorar')}>Explorar</button>
        <button className={aba === 'caca' ? 'ativo' : ''} onClick={() => setAba('caca')}>Caça ao tesouro</button>
        <button className={aba === 'cidade' ? 'ativo' : ''} onClick={() => setAba('cidade')}>Minha cidade</button>
        <button className={aba === 'revisao' ? 'ativo' : ''} onClick={() => setAba('revisao')}>Diversão 🎉</button>
        <b>{pontuar(missoes)} pontos</b>
      </nav>
      {aba === 'explorar' ? <Explorar />
        : aba === 'caca' ? <Caca pontos={caca?.length ? caca : CACA_PADRAO} achados={extras.caca || 0} achar={(n) => gravar('caca', n)} pausado={pausado} />
        : aba === 'revisao' ? <Revisao ano={ano} tri={tri} extras={extras} gravar={gravar} pausado={pausado} Missao={Missao} />
        : aba === 'cidade' ? <MinhaCidade inicial={extras.cidade} gravar={(v) => gravar('cidade', v)} pausado={pausado} />
        : m ? <Missao key={m.id} total={MISSOES.length} m={m} feita={missoes[m.id]} salvar={salvar} pausado={pausado} seguir={() => setId(MISSOES.find((x) => !missoes[x.id] && x.id !== m.id)?.id || null)} />
        : retomando ? <Retomada ano={ano} tri={tri} missoes={missoes} feitas={extras.retomada || {}} gravar={gravar} pausado={pausado} fechar={() => setRetomando(false)} />
        : <><Convite ano={ano} tri={tri} missoes={missoes} feitas={extras.retomada || {}} abrir={() => setRetomando(true)} /><div className="ex-cartao"><h2>Expedição concluída! 🏁</h2><p>Você acertou {Object.values(missoes).filter((x) => x.a).length} de {MISSOES.length} missões e fez {pontuar(missoes)} de {MISSOES.length * 100} pontos.</p><p>Use a aba Explorar para continuar viajando pelo mapa.</p></div></>}
    </div>)
}

function Missao({ total, rotulo, semDica, m, feita, salvar, pausado, seguir }) {
  const opcoes = useMemo(() => m.opcoes && (m.relevo ? m.opcoes : embaralhar(m.opcoes)), [m])
  const perfis = useMemo(() => m.relevo && embaralhar(m.opcoes), [m])
  const [toque, setToque] = useState(null)
  const [area, setArea] = useState('')
  const [dica, setDica] = useState(false)
  const [certo, setCerto] = useState(null)
  const responder = (a) => { setCerto(a); salvar(m.id, { a, d: dica }) }
  const fim = certo !== null || !!feita
  return (
    <div className="ex-cartao">
      <h3>{rotulo || `Missão ${m.id} de ${total}: ${m.nome}`}</h3>
      <p>{m.texto}</p>
      {m.mapa && <Mapa {...m.mapa} marcado={toque} toque={m.alvo && !fim && !pausado ? setToque : undefined} />}
      {m.relevo && <Curvas />}
      {m.toque && <Mapa camada={m.toque.camada} escolhido={area} toqueArea={!fim && !pausado ? setArea : undefined} />}
      {!fim && <>
        {m.toque ? <button disabled={!area || pausado} onClick={() => responder(area === m.toque.codigo)}>Confirmar o lugar marcado</button>
          : m.alvo ? <button disabled={!toque || pausado} onClick={() => responder(km(toque, m.alvo) <= 25)}>Confirmar o ponto marcado</button>
          : m.relevo ? <div className="ex-opcoes">{perfis.map((o, i) => <button key={o} disabled={pausado} aria-label={'Perfil ' + (i + 1)} onClick={() => responder(o === m.ok)}><Perfil d={PERFIS[o]} /></button>)}</div>
            : <div className="ex-opcoes">{opcoes.map((o) => <button key={o} disabled={pausado} onClick={() => responder(o === m.ok)}>{o}</button>)}</div>}
        {m.dica && !semDica && (dica ? <p className="ex-dica">{m.dica}</p> : <button className="ex-sec" onClick={() => setDica(true)}>Pedir dica (a missão passa a valer 70)</button>)}
      </>}
      {pausado && !fim && <p className="ex-dica">O professor pausou a sessão. Aguarde.</p>}
      {fim && <><p className={(certo ?? feita.a) ? 'ex-certo' : 'ex-errado'} role="status">{(certo ?? feita.a) ? 'Muito bem! ' : 'Não foi desta vez. '}{m.porque}</p><button onClick={seguir}>Continuar</button></>}
    </div>)
}

// Trilha de Retomada: convite ao terminar as missões e a rodada curta. Grava uma vez, no fim (pouco tráfego).
function Convite({ ano, tri, missoes, feitas, abrir }) {
  const lista = itensExpedicao(ano, tri, missoes)
  if (!lista.length) return null
  if (lista.every((m) => m.id in feitas)) return <div className="ex-cartao"><p>🔁 Retomada concluída: você acertou {lista.filter((m) => feitas[m.id]).length} de {lista.length}.</p></div>
  return <div className="ex-cartao"><p>🔁 <b>Trilha de Retomada</b>: cerca de 5 minutos só com o que você errou.</p><button onClick={abrir}>Começar a retomada</button></div>
}

function Retomada({ ano, tri, missoes, feitas, gravar, pausado, fechar }) {
  const [lista] = useState(() => itensExpedicao(ano, tri, missoes).filter((m) => !(m.id in feitas)))
  const [i, setI] = useState(0)
  const [respostas, setRespostas] = useState({})
  const [erro, setErro] = useState('')
  const [indo, setIndo] = useState(false)
  async function sair() {
    if (Object.keys(respostas).length) {
      setIndo(true)
      const falha = await gravar('retomada', { ...feitas, ...respostas })
      setIndo(false)
      if (falha) return setErro(falha)
    }
    fechar()
  }
  return (
    <>
      {i < lista.length
        ? <Missao key={i} m={lista[i]} rotulo={`🔁 Trilha de Retomada: ${i + 1} de ${lista.length}`} semDica salvar={(id, r) => setRespostas((x) => ({ ...x, [id]: r.a }))} pausado={pausado} seguir={() => (i + 1 === lista.length ? (setI(i + 1), sair()) : setI(i + 1))} />
        : <div className="ex-cartao"><h2>Retomada concluída! 🏁</h2></div>}
      {erro && <p className="ex-errado" role="status">{erro}</p>}
      <button className="ex-sec" disabled={indo} onClick={sair}>Voltar</button>
    </>)
}

function Explorar() {
  const [mapa, setMapa] = useState(null)
  const [onde, setOnde] = useState(null)
  const [falhou, setFalhou] = useState(false)
  function iniciar(m) {
    setMapa(m)
    m.on('error', () => { if (!m.isStyleLoaded()) setFalhou(true) })
  }
  const grau = (v, p, n) => Math.abs(v).toFixed(4).replace('.', ',') + '° ' + (v >= 0 ? p : n)
  return (
    <div className="ex-cartao">
      <div className="ex-botoes">{LUGARES.map(([n, c, z]) => <button key={n} className="ex-sec" onClick={() => mapa?.flyTo({ center: c, zoom: z })}>{n}</button>)}</div>
      {falhou && <p className="ex-errado">O mapa do mundo não carregou. Confira a internet. As missões continuam funcionando.</p>}
      <Mapa livre centro={LUGARES[0][1]} zoom={11} aoIniciar={iniciar} toque={setOnde} marcado={onde} />
      <p>{onde ? <>Latitude <b>{grau(onde[1], 'N', 'S')}</b> · Longitude <b>{grau(onde[0], 'L', 'O')}</b></> : 'Toque no mapa para ver as coordenadas do ponto. O quadrado com “N” volta o norte para cima.'}</p>
    </div>)
}
