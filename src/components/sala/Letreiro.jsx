import { semAcento } from '../../lib/sala'

export const ALFABETO = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ']
// Palavra oculta: letras reveladas aparecem com o acento original; hífen e espaço ficam sempre visíveis
export default function Letreiro({ palavra, reveladas, aoTocar }) {
  return (
    <div className="sl-letreiro" aria-live="polite">
      {palavra.split(/\s+/).map((w, k) => (
        <span key={k} className="sl-palavra">{[...w].map((x, i) => {
          const base = semAcento(x)
          if (!/^[A-Z]$/.test(base)) return <i key={i} className="sinal">{x}</i>
          const on = reveladas.includes(base)
          return aoTocar ? <button key={i} className={on ? 'on' : ''} onClick={() => aoTocar(base)} aria-label={on ? x : 'letra oculta'} title={on ? 'Ocultar esta letra' : 'Revelar esta letra'}>{on ? x.toUpperCase() : ''}</button> : <i key={i} className={on ? 'on' : ''} aria-label={on ? x : 'letra oculta'}>{on ? x.toUpperCase() : ''}</i>
        })}</span>))}
    </div>
  )
}
export const Dicas = ({ dicas, n }) => n > 0 && dicas.length > 0 && <ul className="sl-dicas">{dicas.slice(0, n).map((d, i) => <li key={i}>💡 {d}</li>)}</ul>
