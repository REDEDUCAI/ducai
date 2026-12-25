import { useEffect, useState } from 'react'
import { chave } from '../lib/opcoes'
import { anoDaTurma } from '../lib/bncc'
import { rotuloAno } from '../lib/ano'

const partes = (nome) => { const m = /^(\d+)\s*º\s*(.*)$/.exec(nome.trim()); return m ? [m[1] + 'º', m[2].trim()] : [nome, ''] }
const anoDe = (t) => (anoDaTurma(t) ? (anoDaTurma(t) < 10 ? anoDaTurma(t) + 'º' : rotuloAno(anoDaTurma(t))) : partes(t.nome)[0])
const rot = (t) => (partes(t.nome)[1] || t.nome) + (t.dono_id ? ' (minha turma)' : '')

// Escolha em três campos: Disciplina, Ano e Turma.
// Com "multiplo", as turmas do ano viram caixas de marcar e onChange recebe uma lista de chaves.
export default function Seletor({ opcoes, onChange, multiplo, inicial }) {
  const [comp, setComp] = useState('')
  const [ano, setAno] = useState('')
  const [letras, setLetras] = useState([])
  const comps = [...new Map(opcoes.map((o) => [o.comp.id, o.comp])).values()].sort((a, b) => a.nome.localeCompare(b.nome))
  const daComp = opcoes.filter((o) => o.comp.id === comp)
  const anos = [...new Set(daComp.map((o) => anoDe(o.turma)))].sort()
  const doAno = daComp.filter((o) => anoDe(o.turma) === ano).sort((a, b) => a.turma.nome.localeCompare(b.turma.nome))
  const achadas = doAno.filter((o) => letras.includes(o.turma.id))
  const chaves = achadas.map(chave)

  useEffect(() => { onChange(multiplo ? chaves : chaves[0] || ''); if (!multiplo && chaves[0]) localStorage.setItem('ducai-ultima-turma', chaves[0]) }, [chaves.join()])
  // Poupa cliques: lembra a última disciplina e escolhe sozinho quando só há um ano ou uma turma
  useEffect(() => {
    if (comp) return
    // Link que já traz a turma (inicial = { turma, comp })
    const veio = inicial?.turma && opcoes.find((o) => o.turma.id === inicial.turma && (!inicial.comp || o.comp.id === inicial.comp))
    if (veio) { setComp(veio.comp.id); setAno(anoDe(veio.turma)); return setLetras([veio.turma.id]) }
    const ultima = localStorage.getItem('ducai-ultima-disciplina')
    // Volta direto na última turma usada (chamada, notas e plano sem escolher tudo de novo)
    const t = !multiplo && opcoes.find((o) => chave(o) === localStorage.getItem('ducai-ultima-turma'))
    if (t) { setComp(t.comp.id); setAno(anoDe(t.turma)); return setLetras([t.turma.id]) }
    if (comps.length === 1) setComp(comps[0].id)
    else if (ultima && comps.some((c) => c.id === ultima)) setComp(ultima)
  }, [opcoes])
  useEffect(() => { if (comp) localStorage.setItem('ducai-ultima-disciplina', comp); if (comp && !ano && anos.length === 1) setAno(anos[0]) }, [comp])
  useEffect(() => { if (ano && !letras.length && doAno.length === 1) setLetras([doAno[0].turma.id]) }, [ano, comp])
  // Turma própria e turma da rede não se misturam no mesmo plano
  const marcar = (o) => {
    const id = o.turma.id
    if (letras.includes(id)) return setLetras(letras.filter((x) => x !== id))
    const mesmoTipo = letras.filter((x) => !!doAno.find((d) => d.turma.id === x)?.turma.dono_id === !!o.turma.dono_id)
    setLetras([...mesmoTipo, id])
  }

  return (
    <div className="linha seletor">
      <label>Disciplina
        <select value={comp} onChange={(e) => { setComp(e.target.value); setAno(''); setLetras([]) }}>
          <option value="">Escolha</option>{comps.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
        </select>
      </label>
      <label>{anos.some((a) => /série|etapa/.test(a)) ? 'Ano, série ou etapa' : 'Ano'}
        <select value={ano} disabled={!comp} onChange={(e) => { setAno(e.target.value); setLetras([]) }}>
          <option value="">Escolha</option>{anos.map((a) => <option key={a}>{a}</option>)}
        </select>
      </label>
      {multiplo ? (
        <div className="campo-turmas"><span>Turmas (marque uma ou mais)</span>
        <fieldset className="turmas-marcar" disabled={!ano} aria-label="Turmas">
          {doAno.map((o) => (
            <label key={o.turma.id} className="caixa"><input type="checkbox" checked={letras.includes(o.turma.id)} onChange={() => marcar(o)} /> {rot(o.turma)}{o.professor && <small> · {o.professor}</small>}</label>
          ))}
        </fieldset>
        </div>
      ) : (
        <label>Turma
          <select value={letras[0] || ''} disabled={!ano} onChange={(e) => setLetras(e.target.value ? [e.target.value] : [])}>
            <option value="">Escolha</option>{doAno.map((o) => <option key={o.turma.id} value={o.turma.id}>{rot(o.turma)}</option>)}
          </select>
        </label>
      )}
      {achadas.length > 0 && <span className="turma-escolhida">{achadas.length > 1 ? 'Turmas' : 'Turma'} <b>{achadas.map((o) => o.turma.nome).join(', ')}</b>{!multiplo && achadas[0].professor && <> · Prof.: {achadas[0].professor}</>}</span>}
    </div>
  )
}
