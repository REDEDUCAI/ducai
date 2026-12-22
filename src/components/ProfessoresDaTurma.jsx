import { colunaComps } from '../lib/ano'
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

// Professores da turma por disciplina (um por disciplina) e botão "Vincular professor"
export default function ProfessoresDaTurma({ turmaId, gestor }) {
  const [comps, setComps] = useState([])
  const [profs, setProfs] = useState([])
  const [vinc, setVinc] = useState([])
  const [abrir, setAbrir] = useState(false)
  const [comp, setComp] = useState('')
  const [prof, setProf] = useState('')
  const [msg, setMsg] = useState('')

  async function carregar() {
    const [c, p, v] = await Promise.all([
      supabase.from('componentes').select('id,codigo,nome').eq(colunaComps(), true).order('nome'),
      gestor ? supabase.from('perfis').select('id,nome,email,disciplinas').eq('papel', 'professor').order('nome') : { data: [] },
      supabase.from('vinculos').select('id,componente_id,professor_id,perfis(nome)').eq('turma_id', turmaId),
    ])
    setComps(c.data || []); setProfs(p.data || []); setVinc(v.data || [])
  }
  useEffect(() => { carregar() }, [turmaId])

  const cAtual = comps.find((x) => x.id === comp)
  const livres = comps.filter((c) => !vinc.some((v) => v.componente_id === c.id))
  const aptos = profs.filter((p) => cAtual && (p.disciplinas || []).includes(cAtual.codigo))
  async function vincular() {
    const { error } = await supabase.from('vinculos').insert({ turma_id: turmaId, componente_id: comp, professor_id: prof })
    setMsg(error ? 'Erro: ' + (error.code === '23505' ? 'esta disciplina já tem professor nesta turma.' : error.message) : 'Professor vinculado.')
    if (!error) { setComp(''); setProf(''); setAbrir(false); carregar() }
  }
  async function remover(v) {
    if (!window.confirm('Remover este professor da turma?')) return
    const { error } = await supabase.from('vinculos').delete().eq('id', v.id)
    setMsg(error ? 'Erro: ' + error.message : 'Vínculo removido.'); if (!error) carregar()
  }

  return (
    <div className="cartao">
      <h3>Professores da turma</h3>
      <table>
        <thead><tr><th>Disciplina</th><th>Professor</th>{gestor && <th />}</tr></thead>
        <tbody>{comps.map((c) => { const v = vinc.find((x) => x.componente_id === c.id); return (
          <tr key={c.id}><td>{c.nome}</td><td>{v ? v.perfis?.nome : <span className="dica">sem professor</span>}</td>
            {gestor && <td>{v && <button className="link" onClick={() => remover(v)}>Remover</button>}</td>}</tr>
        ) })}</tbody>
      </table>
      {gestor && !abrir && <button onClick={() => setAbrir(true)} disabled={!livres.length}>+ Vincular professor</button>}
      {gestor && abrir && (
        <div className="linha">
          <select value={comp} onChange={(e) => { setComp(e.target.value); setProf('') }}>
            <option value="">1. Disciplina</option>{livres.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
          <select value={prof} disabled={!comp} onChange={(e) => setProf(e.target.value)}>
            <option value="">2. Professor</option>{aptos.map((p) => <option key={p.id} value={p.id}>{p.nome || p.email}</option>)}
          </select>
          <button disabled={!comp || !prof} onClick={vincular}>Vincular</button>
          <button className="link" onClick={() => setAbrir(false)}>Cancelar</button>
          {comp && !aptos.length && <span className="dica">Nenhum professor com esta disciplina. Defina as disciplinas na ficha do professor (aba Professores).</span>}
        </div>
      )}
      {msg && <p className="aviso">{msg}</p>}
    </div>
  )
}
