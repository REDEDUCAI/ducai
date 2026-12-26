import { useEffect, useState } from 'react'
import { NIVEIS, embaralhar, letrasDe, palavrasValidas, sortear } from '../../lib/sala'
import Letreiro, { Dicas } from './Letreiro'
import Roda from './Roda'
import { PontoDaVez } from './placar'

// O que a roleta pode dar; o professor liga e desliga cada resultado
const TIPOS = { letra: 'Revelar letra', dica: 'Ganhar dica', tentar: 'Tentar a palavra', passar: 'Passar a vez', bonus: 'Bônus +2', desafio: 'Desafio' }

export default function RoletaPalavras({ atividade, nivel, placar }) {
  const [lista] = useState(() => embaralhar(palavrasValidas(atividade.palavras)))
  const [ativos, setAtivos] = useState(Object.keys(TIPOS))
  const [i, setI] = useState(0)
  const [reveladas, setReveladas] = useState([])
  const [passado, setPassado] = useState([]) // para desfazer
  const [dicas, setDicas] = useState(nivel === 'facil' ? 1 : 0)
  const [msg, setMsg] = useState('')
  const [dado, setDado] = useState('')
  const p = lista[i], letras = letrasDe(p.palavra)
  // Quantas dicas a palavra oferece depende da dificuldade
  const maxDicas = Math.min(p.dicas.length, { facil: 3, medio: 2, dificil: 1 }[nivel])
  const ocultas = letras.filter((x) => !reveladas.includes(x)), fim = !ocultas.length
  const mudar = (l) => { setPassado([...passado, reveladas]); setReveladas(l) }
  const sortearLetra = () => { const x = sortear(ocultas); mudar([...reveladas, x]); return x }
  const tipos = Object.keys(TIPOS).filter((t) => ativos.includes(t) && (t !== 'dica' || dicas < maxDicas) && ((t !== 'passar' && t !== 'bonus') || placar.equipes.length))
  const fatias = tipos.length ? (tipos.length < 4 ? [...tipos, ...tipos] : tipos) : []
  // A roda só troca de fatias no começo do giro ou quando o professor muda as opções
  const [roda, setRoda] = useState(fatias)
  const temEquipes = placar.equipes.length > 0
  useEffect(() => { setRoda(fatias) }, [ativos, i, temEquipes])
  const escolher = () => { if (!fatias.length) return null; setRoda(fatias); return { i: Math.floor(Math.random() * fatias.length), n: fatias.length } }
  function parou(k) {
    const t = roda[k]
    if (t === 'letra') setMsg(`Saiu a letra ${sortearLetra()}!`)
    if (t === 'dica') { setDicas(dicas + 1); setMsg('Nova dica!') }
    if (t === 'tentar') setMsg('Pode tentar a palavra!')
    if (t === 'passar') { placar.proxima(); setMsg('Passou a vez!') }
    if (t === 'bonus') { placar.pontuar(placar.vez, 2); setMsg(`Bônus: +2 para ${placar.daVez.nome}!`) }
    if (t === 'desafio') setMsg('Desafio: em 30 segundos, explique o tema sem dizer a palavra.')
  }
  const abrir = (k) => { setI(k); setReveladas([]); setPassado([]); setDicas(nivel === 'facil' ? 1 : 0); setMsg(''); setDado('') }
  return (
    <div className="sl-jogo">
      <Letreiro palavra={p.palavra} reveladas={reveladas} aoTocar={(x) => mudar(reveladas.includes(x) ? reveladas.filter((y) => y !== x) : [...reveladas, x])} />
      <Dicas dicas={p.dicas} n={dicas} />
      {msg && !fim && <p className="sl-msg" role="status">{msg}</p>}
      {fim ? <div className="sl-fim"><b className="ok">🎉 Palavra descoberta!</b><PontoDaVez placar={placar} dado={dado} aoDar={setDado} />
        {i + 1 < lista.length ? <button className="sl-grande" onClick={() => { abrir(i + 1); placar.proxima() }}>Próxima palavra ›</button> : <button className="sl-grande" onClick={() => abrir(0)}>Jogar de novo</button>}</div>
        : <Roda itens={roda.map((t) => TIPOS[t])} escolher={escolher} aoParar={parou} />}
      {!fim && <div className="linha sl-centro">
        <button onClick={() => setMsg(`Saiu a letra ${sortearLetra()}!`)}>🔤 Sortear letra</button>
        {dicas < p.dicas.length && <button className="link" onClick={() => setDicas(dicas + 1)}>💡 Dar dica</button>}
        <button className="link" disabled={!passado.length} onClick={() => { setReveladas(passado[passado.length - 1]); setPassado(passado.slice(0, -1)); setMsg('') }}>↶ Desfazer letra</button>
        <button className="link" onClick={() => mudar(letras)}>Acertaram: mostrar a palavra</button>
      </div>}
      <details className="nao-projetar"><summary>O que a roleta pode dar</summary>
        <div className="linha">{Object.entries(TIPOS).map(([k, v]) => <label key={k} className="caixa"><input type="checkbox" checked={ativos.includes(k)} onChange={() => setAtivos(ativos.includes(k) ? ativos.filter((x) => x !== k) : [...ativos, k])} /> {v}</label>)}</div>
        <p className="dica">“Passar a vez” e “Bônus” só aparecem quando há equipes. Toque em uma casa da palavra para revelar ou ocultar a letra.</p></details>
      <p className="dica sl-centro-t">Palavra {i + 1} de {lista.length}</p>
    </div>
  )
}
