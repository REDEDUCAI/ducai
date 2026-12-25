import { useState } from 'react'
import { km } from '../../lib/expedicao'
import Mapa from './Mapa'

// Caça padrão: lugares do Espírito Santo, com pistas de direção e coordenadas. [pista, longitude, latitude, nome]
export const CACA_PADRAO = [
  ['Comece pela capital do Espírito Santo.', -40.3377, -20.3194, 'Vitória'],
  ['Siga para o sul até a cidade famosa pela areia monazítica.', -40.4997, -20.6713, 'Guarapari'],
  ['Siga para sudoeste, pelo litoral, até a cidade de São José de Anchieta.', -40.6456, -20.8052, 'Anchieta'],
  ['Vá para o interior até perto de 20,85° S e 41,11° O.', -41.1128, -20.8489, 'Cachoeiro de Itapemirim'],
  ['Agora vá bem ao norte, onde o Rio Doce passa antes de chegar ao mar, perto de 19,39° S.', -40.0723, -19.3946, 'Linhares'],
]
export const RAIO = 15 // km

// Toca no mapa; se estiver perto, o ponto entra na rota e a próxima pista aparece
export default function Caca({ pontos, achados, achar, pausado }) {
  const [toque, setToque] = useState(null)
  const [msg, setMsg] = useState('')
  const n = Math.min(achados, pontos.length)
  const atual = pontos[n]
  const rota = pontos.slice(0, n).map((p) => [p[1], p[2]])
  const total = rota.slice(1).reduce((s, p, i) => s + km(rota[i], p), 0)
  function conferir() {
    const d = km(toque, [atual[1], atual[2]])
    if (d > RAIO) return setMsg(d > 60 ? 'Ainda está longe. Releia a pista.' : 'Está perto! Aproxime o mapa e tente de novo.')
    setMsg(`Achou: ${atual[3]}!`); setToque(null); achar(n + 1)
  }
  return (
    <div className="ex-cartao">
      <h3>Caça ao tesouro: {n} de {pontos.length} 💰</h3>
      <p>{atual ? atual[0] : 'Você encontrou todos os tesouros! Veja a sua rota no mapa.'}</p>
      <Mapa livre centro={[-40.6, -19.9]} zoom={6.5} marcado={toque} toque={atual && !pausado ? (p) => { setToque(p); setMsg('') } : undefined} rota={rota} />
      {rota.length > 1 && <p>Sua rota tem cerca de <b>{Math.round(total)} km</b> em linha reta.</p>}
      {msg && <p className="ex-dica" role="status">{msg}</p>}
      {atual && <button disabled={!toque || pausado} onClick={conferir}>Cavar aqui</button>}
    </div>)
}
