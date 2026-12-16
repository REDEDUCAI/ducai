import { useEffect, useState } from 'react'
import { chave } from '../lib/opcoes'

const partes = (nome) => { const m = /^(\d+)\s*º\s*(.*)$/.exec(nome.trim()); return m ? [m[1] + 'º', m[2].trim()] : [nome, ''] }

// Escolha em três campos: Disciplina, Ano e Turma. Devolve a chave turma|componente.
export default function Seletor({ opcoes, onChange }) {
  const [comp, setComp] = useState('')
  const [ano, setAno] = useState('')
  const [letra, setLetra] = useState('')
  const comps = [...new Map(opcoes.map((o) => [o.comp.id, o.comp])).values()].sort((a, b) => a.nome.localeCompare(b.nome))
  const daComp = opcoes.filter((o) => o.comp.id === comp)
  const anos = [...new Set(daComp.map((o) => partes(o.turma.nome)[0]))].sort()
  const letras = [...new Set(daComp.filter((o) => partes(o.turma.nome)[0] === ano).map((o) => partes(o.turma.nome)[1]))].sort()
  const achada = daComp.find((o) => partes(o.turma.nome)[0] === ano && partes(o.turma.nome)[1] === letra)

  useEffect(() => { onChange(achada ? chave(achada) : '') }, [achada && chave(achada)])
  useEffect(() => { if (comps.length === 1 && !comp) setComp(comps[0].id) }, [opcoes])

  return (
    <div className="linha seletor">
      <label>Disciplina
        <select value={comp} onChange={(e) => { setComp(e.target.value); setAno(''); setLetra('') }}>
          <option value="">Escolha</option>{comps.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
        </select>
      </label>
      <label>Ano
        <select value={ano} disabled={!comp} onChange={(e) => { setAno(e.target.value); setLetra('') }}>
          <option value="">Escolha</option>{anos.map((a) => <option key={a}>{a}</option>)}
        </select>
      </label>
      <label>Turma
        <select value={letra} disabled={!ano} onChange={(e) => setLetra(e.target.value)}>
          <option value="">Escolha</option>{letras.map((l) => <option key={l}>{l}</option>)}
        </select>
      </label>
      {achada && <span className="turma-escolhida">Turma <b>{achada.turma.nome}</b>{achada.professor && <> · Prof.: {achada.professor}</>}</span>}
    </div>
  )
}
