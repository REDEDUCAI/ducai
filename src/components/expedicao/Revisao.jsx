import { useState } from 'react'
import { JOGOS, revisaoDe } from '../../lib/expedicao'

const PISTA = { rev1: '🏎️', rev3: '🚶' }

// Jogos de revisão: tudo o que o ano viu até o trimestre da sessão. O primeiro resultado vai para o relatório.
export default function Revisao({ ano, tri, extras, gravar, pausado, Missao }) {
  const [jogo, setJogo] = useState(null) // { chave, lista, i, certas }
  const [erro, setErro] = useState('')
  const comecar = (chave) => { setErro(''); setJogo({ chave, lista: revisaoDe(ano, tri, chave), i: 0, certas: 0, hab: {} }) }

  if (!jogo) return (
    <div className="ex-cartao">
      <h3>Diversão e revisão 🎉</h3>
      <p>Três jogos com o que você viu {tri === 4 ? 'nas Conexões' : `até o ${tri > 4 ? tri - 4 : tri}º trimestre`}.</p>
      <div className="ex-jogos">{JOGOS.map((j) => <button key={j.chave} onClick={() => comecar(j.chave)}><span>{j.icone}</span><b>{j.nome}</b><small>{extras[j.chave] ? `Você fez ${extras[j.chave].certas} de ${extras[j.chave].total}. Jogue de novo!` : j.sobre}</small></button>)}</div>
    </div>)

  const { chave, lista, i, certas, hab } = jogo
  const info = JOGOS.find((j) => j.chave === chave)
  const fim = i >= lista.length
  const passo = chave === 'rev3' ? i + certas : i // na trilha, acerto anda duas casas
  const casas = chave === 'rev3' ? lista.length * 2 : lista.length
  async function seguir() {
    setJogo({ ...jogo, i: i + 1 })
    if (i + 1 === lista.length && !extras[chave]) setErro((await gravar(chave, { certas, total: lista.length, hab })) || '')
  }
  return (
    <>
      {PISTA[chave] && <div className="ex-pista" role="img" aria-label={`Você está em ${passo} de ${casas}`}><span style={{ left: `calc(${(passo / casas) * 100}% - ${(passo / casas) * 2}rem)` }}>{PISTA[chave]}</span><i>🏁</i></div>}
      {fim ? <div className="ex-cartao"><h2>{info.icone} Fim de jogo!</h2><p>Você acertou <b>{certas} de {lista.length}</b>. {certas >= lista.length * 0.7 ? 'Mandou muito bem!' : 'Jogue de novo e revise o que faltou.'}</p>{erro && <p className="ex-errado">{erro}</p>}
        <div className="ex-botoes"><button onClick={() => comecar(chave)}>Jogar de novo</button><button className="ex-sec" onClick={() => setJogo(null)}>Escolher outro jogo</button></div></div>
        : <div className={'ex-' + chave}><Missao key={chave + i} m={lista[i]} rotulo={`${info.icone} ${info.nome}: ${i + 1} de ${lista.length}`} semDica salvar={(_, r) => setJogo((j) => {
          const h = lista[i].hab.startsWith('EF') ? lista[i].hab : `EF0${ano}${lista[i].hab}`, [c, t] = j.hab[h] || [0, 0]
          return { ...j, certas: j.certas + (r.a ? 1 : 0), hab: { ...j.hab, [h]: [c + (r.a ? 1 : 0), t + 1] } }
        })} pausado={pausado} seguir={seguir} /></div>}
    </>)
}
