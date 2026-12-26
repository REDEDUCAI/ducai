import { useState } from 'react'
import { MarcaDucai } from '../../lib/marca'

// Passaporte do passeio: um carimbo por ponto visitado. Fica só no aparelho (nada vai para o servidor) e é
// separado por estudante, para o aparelho da escola não misturar os carimbos.
const resumo = (t) => [...t].reduce((h, l) => (Math.imul(h, 31) + l.charCodeAt(0)) >>> 0, 7).toString(36)
export function useCarimbos(aluno) {
  const chave = `ducai-passaporte-${aluno.aluno ? resumo(`${aluno.turma}|${aluno.aluno}|${aluno.ano}`) : 'teste'}`
  const [carimbos, setCarimbos] = useState(() => { try { return JSON.parse(localStorage.getItem(chave)) || {} } catch { return {} } })
  function carimbar(id) {
    setCarimbos((c) => {
      if (c[id]) return c
      const novo = { ...c, [id]: new Date().toLocaleDateString('pt-BR') }
      try { localStorage.setItem(chave, JSON.stringify(novo)) } catch { /* sem espaço: vale só nesta tela */ }
      return novo
    })
  }
  return [carimbos, carimbar]
}

export function Passaporte({ acervo, aluno, carimbos, circuito, fechar }) {
  const circuitos = acervo.galerias.map(([c, nome]) => {
    const ids = acervo.salaDe(aluno.ano, c).obras
    return { c, cidade: nome.split(' · ')[0], nome: nome.split(' · ')[1], ids, feitos: ids.filter((id) => carimbos[id]).length }
  })
  const [certificado, setCertificado] = useState(() => circuitos.find((x) => x.c === circuito && x.feitos === x.ids.length) || null)
  return <div className="ps-passaporte" role="dialog" aria-modal="true" aria-label="Meu passaporte" onKeyDown={(e) => { if (e.key === 'Escape') fechar() }}>
    <div className="ps-pass-caixa">
      {certificado ? <div className="ps-cert">
        <small>DUCAI · Passeio pelo Patrimônio Capixaba</small>
        <h2>Certificado</h2>
        <p>{aluno.aluno ? <><b>{aluno.aluno}</b>, da turma {aluno.turma},</> : <><b>Estudante</b></>} visitou os {certificado.ids.length} pontos do circuito</p>
        <h3>{certificado.nome}</h3>
        <p>em {certificado.cidade} (ES).</p>
        <p><small>{certificado.ids.map((id) => carimbos[id]).sort((a, b) => a.split('/').reverse().join().localeCompare(b.split('/').reverse().join())).pop()}</small></p>
        <MarcaDucai />
      </div> : <>
        <h2>🛂 Meu passaporte</h2>
        <p><small>Cada ponto que você abre ganha um carimbo. Os carimbos ficam só neste aparelho.</small></p>
        {circuitos.map((x) => <div key={x.c} className="ps-pass-linha">
          <b>{x.nome} <small>({x.cidade})</small></b><span>{x.ids.map((id) => <i key={id} className={carimbos[id] ? 'ps-carimbo' : ''} title={acervo.obraDe(id).titulo} />)}</span><em>{x.feitos} de {x.ids.length}</em>
          {x.feitos === x.ids.length && <button onClick={() => setCertificado(x)}>🎓 Certificado</button>}
        </div>)}
      </>}
      <div className="ps-pass-botoes">
        {certificado && <><button onClick={() => window.print()}>🖨️ Imprimir ou salvar em PDF</button><button onClick={() => setCertificado(null)}>🛂 Ver passaporte</button></>}
        <button autoFocus onClick={fechar}>Fechar</button>
      </div>
    </div>
  </div>
}
