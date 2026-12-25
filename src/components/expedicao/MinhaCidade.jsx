import { useState } from 'react'

export const PECAS = [['', 'Apagar', '⬜'], ['rua', 'Rua', '🛣️'], ['casa', 'Moradia', '🏠'], ['escola', 'Escola', '🏫'], ['saude', 'Saúde', '🏥'], ['loja', 'Comércio', '🏪'], ['industria', 'Indústria', '🏭'], ['praca', 'Praça', '⛲'], ['mata', 'Área verde', '🌳'], ['rio', 'Rio', '🌊'], ['lavoura', 'Lavoura', '🌾'], ['onibus', 'Ponto de ônibus', '🚏']]
const icone = Object.fromEntries(PECAS.map(([k, , i]) => [k, i]))
export const COLUNAS = 8, LINHAS = 10

export const Desenho = ({ grade = [], tocar }) => (
  <div className="ex-grade">{Array.from({ length: COLUNAS * LINHAS }, (_, i) => <button type="button" key={i} disabled={!tocar} aria-label={`Quadra ${i + 1}: ${PECAS.find((p) => p[0] === (grade[i] || ''))?.[1]}`} onClick={() => tocar?.(i)}>{grade[i] ? icone[grade[i]] : ''}</button>)}</div>)

export default function MinhaCidade({ inicial, gravar, pausado }) {
  const [grade, setGrade] = useState(() => Array.from({ length: COLUNAS * LINHAS }, (_, i) => inicial?.grade?.[i] || ''))
  const [texto, setTexto] = useState(inicial?.texto || '')
  const [peca, setPeca] = useState('rua')
  const [msg, setMsg] = useState('')
  const legenda = PECAS.filter(([k]) => k && grade.includes(k))
  return (
    <div className="ex-cartao">
      <h3>Minha cidade</h3>
      <p>Escolha uma peça e toque nas quadras. O norte fica no alto.</p>
      <div className="ex-botoes">{PECAS.map(([k, n, i]) => <button key={n} className={peca === k ? '' : 'ex-sec'} aria-pressed={peca === k} onClick={() => setPeca(k)}>{i} {n}</button>)}</div>
      <Desenho grade={grade} tocar={pausado ? undefined : (i) => { setGrade((g) => g.map((v, j) => (j === i ? peca : v))); setMsg('') }} />
      {legenda.length > 0 && <p><b>Legenda:</b> {legenda.map(([, n, i]) => `${i} ${n}`).join(' · ')}</p>}
      <label>Por que você organizou a cidade assim?<textarea rows="3" maxLength="600" value={texto} onChange={(e) => { setTexto(e.target.value); setMsg('') }} /></label>
      <button disabled={pausado} onClick={async () => setMsg((await gravar({ grade, texto })) || 'Cidade salva!')}>Salvar minha cidade</button>
      {msg && <p className="ex-dica" role="status">{msg}</p>}
    </div>)
}
