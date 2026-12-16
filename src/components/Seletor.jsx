import { useEffect, useState } from 'react'
import { chave } from '../lib/opcoes'

const partes = (nome) => { const m = /^(\d+)\s*º\s*(.*)$/.exec(nome.trim()); return m ? [m[1] + 'º', m[2].trim()] : [nome, ''] }

// Escolha em três campos: Disciplina, Ano e Turma.
// Com "multiplo", as turmas do ano viram caixas de marcar e onChange recebe uma lista de chaves.
export default function Seletor({ opcoes, onChange, multiplo }) {
  const [comp, setComp] = useState('')
  const [ano, setAno] = useState('')
  const [letras, setLetras] = useState([])
  const comps = [...new Map(opcoes.map((o) => [o.comp.id, o.comp])).values()].sort((a, b) => a.nome.localeCompare(b.nome))
  const daComp = opcoes.filter((o) => o.comp.id === comp)
  const anos = [...new Set(daComp.map((o) => partes(o.turma.nome)[0]))].sort()
  const doAno = daComp.filter((o) => partes(o.turma.nome)[0] === ano).sort((a, b) => a.turma.nome.localeCompare(b.turma.nome))
  const achadas = doAno.filter((o) => letras.includes(partes(o.turma.nome)[1]))
  const chaves = achadas.map(chave)

  useEffect(() => { onChange(multiplo ? chaves : chaves[0] || '') }, [chaves.join()])
  useEffect(() => { if (comps.length === 1 && !comp) setComp(comps[0].id) }, [opcoes])
  const marcar = (l) => setLetras(letras.includes(l) ? letras.filter((x) => x !== l) : [...letras, l])

  return (
    <div className="linha seletor">
      <label>Disciplina
        <select value={comp} onChange={(e) => { setComp(e.target.value); setAno(''); setLetras([]) }}>
          <option value="">Escolha</option>{comps.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
        </select>
      </label>
      <label>Ano
        <select value={ano} disabled={!comp} onChange={(e) => { setAno(e.target.value); setLetras([]) }}>
          <option value="">Escolha</option>{anos.map((a) => <option key={a}>{a}</option>)}
        </select>
      </label>
      {multiplo ? (
        <fieldset className="turmas-marcar" disabled={!ano}>
          <legend>Turmas (marque uma ou mais)</legend>
          {doAno.map((o) => { const l = partes(o.turma.nome)[1]; return (
            <label key={o.turma.id} className="caixa"><input type="checkbox" checked={letras.includes(l)} onChange={() => marcar(l)} /> {l}{o.professor && <small> · {o.professor}</small>}</label>
          ) })}
        </fieldset>
      ) : (
        <label>Turma
          <select value={letras[0] || ''} disabled={!ano} onChange={(e) => setLetras(e.target.value ? [e.target.value] : [])}>
            <option value="">Escolha</option>{doAno.map((o) => partes(o.turma.nome)[1]).map((l) => <option key={l}>{l}</option>)}
          </select>
        </label>
      )}
      {achadas.length > 0 && <span className="turma-escolhida">{achadas.length > 1 ? 'Turmas' : 'Turma'} <b>{achadas.map((o) => o.turma.nome).join(', ')}</b>{!multiplo && achadas[0].professor && <> · Prof.: {achadas[0].professor}</>}</span>}
    </div>
  )
}
