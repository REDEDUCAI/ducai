import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'

// Lista de professores da escola
export default function Professores() {
  const [lista, setLista] = useState(null)
  const [comps, setComps] = useState({})
  useEffect(() => {
    Promise.all([
      supabase.from('perfis').select('id,nome,email,disciplinas,vinculos(id)').eq('papel', 'professor').order('nome'),
      supabase.from('componentes').select('codigo,nome'),
    ]).then(([p, c]) => { setLista(p.data || []); setComps(Object.fromEntries((c.data || []).map((x) => [x.codigo, x.nome]))) })
  }, [])
  if (!lista) return <p>Carregando...</p>
  return (
    <section>
      <h2>Professores da escola</h2>
      <p className="dica">Clique no nome para abrir a ficha, definir as disciplinas e vincular as turmas.</p>
      <table>
        <thead><tr><th>Professor</th><th>E-mail</th><th>Disciplinas</th><th>Turmas vinculadas</th></tr></thead>
        <tbody>{lista.map((p) => (
          <tr key={p.id}><td><Link to={`/professores/${p.id}`}><b>{p.nome || '(sem nome)'}</b></Link></td><td>{p.email}</td>
            <td>{(p.disciplinas || []).map((c) => comps[c] || c).join(', ') || <span className="aviso-mini">a definir</span>}</td><td>{p.vinculos?.length || 0}</td></tr>
        ))}</tbody>
      </table>
      {!lista.length && <p>Nenhum professor autorizado ainda.</p>}
    </section>
  )
}
