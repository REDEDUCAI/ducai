import { Link, useSearchParams } from 'react-router-dom'
import { FERRAMENTAS, Ferramenta } from '../components/sala/Ferramentas'
import '../components/sala/sala.css'

// Ferramentas de aula na DUCAI Sala: as mesmas da Sala sem internet
export default function SalaFerramentas() {
  const [sp, setSp] = useSearchParams()
  const k = FERRAMENTAS[sp.get('ver')] ? sp.get('ver') : 'relogio'
  return (
    <>
      <Ferramenta key={k} k={k} voltar={<>
        <Link className="voltar nao-projetar" to="/sala">‹ Voltar para a DUCAI Sala</Link>
        <div className="sl-jogos nao-projetar">{Object.entries(FERRAMENTAS).map(([x, [icone, nome]]) => <button key={x} className={x === k ? '' : 'link'} aria-pressed={x === k} onClick={() => setSp({ ver: x }, { replace: true })}>{icone} {nome}</button>)}</div>
      </>} />
    </>
  )
}
