import { colunaComps } from '../lib/ano'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import ImportarProfessores from '../components/ImportarProfessores'

// Lista de professores da escola: com acesso (perfil) e só com ficha (aguardando acesso)
export default function Professores() {
  const [lista, setLista] = useState(null)
  const [comps, setComps] = useState({})
  const ir = useNavigate()
  const [imp, setImp] = useState(false)
  const carregar = () => {
    Promise.all([
      supabase.from('perfis').select('id,nome,email,papel,disciplinas,vinculos(turma_id,turmas(dono_id))').in('papel', ['professor', 'pendente']).order('nome'),
      supabase.from('fichas_professores').select('id,nome,email,telefone,disciplinas,perfil_id').order('nome'),
      supabase.from('componentes').select('codigo,nome').eq(colunaComps(), true),
    ]).then(([p, f, c]) => {
      const fichas = f.data || []
      const comFicha = new Set(fichas.map((x) => x.perfil_id).filter(Boolean))
      const perfis = (p.data || []).filter((x) => x.papel === 'professor' || comFicha.has(x.id))
        .map((x) => ({ ...x, tel: fichas.find((y) => y.perfil_id === x.id)?.telefone, link: `/professores/${x.id}`, situacao: x.papel === 'pendente' ? 'Aguardando autorização' : 'Ativo' }))
      const soFicha = fichas.filter((x) => !x.perfil_id).map((x) => ({ ...x, tel: x.telefone, vinculos: [], link: `/professores/ficha/${x.id}`, situacao: 'Sem acesso ainda' }))
      setLista([...perfis, ...soFicha].sort((a, b) => (a.nome || '').localeCompare(b.nome || '')))
      setComps(Object.fromEntries((c.data || []).map((x) => [x.codigo, x.nome])))
    })
  }
  useEffect(() => { carregar() }, [])
  if (!lista) return <p>Carregando...</p>
  return (
    <section>
      <div className="topo-pagina">
        <div className="linha entre">
          <h2>Professores da escola</h2>
          <div className="linha">
            <button className="link" onClick={() => setImp(!imp)}>⇪ Importar planilha</button>
            <button onClick={() => ir('/professores/novo')}>+ Novo professor</button>
          </div>
        </div>
        <p className="dica">Clique no nome para abrir a ficha, definir as disciplinas e vincular as turmas.</p>
      </div>
      {imp && <ImportarProfessores onFim={() => { setImp(false); carregar() }} />}
      <table className="em-cartoes">
        <thead><tr><th>Professor</th><th>E-mail</th><th>Telefone</th><th>Disciplinas</th><th>Turmas</th><th>Situação</th></tr></thead>
        <tbody>{lista.map((p) => (
          <tr key={p.link}><td><Link to={p.link}><b>{p.nome || '(sem nome)'}</b></Link></td><td>{p.email}</td><td>{p.tel}</td>
            <td>{(p.disciplinas || []).map((c) => comps[c] || c).join(', ') || <span className="aviso-mini">a definir</span>}</td><td>{new Set((p.vinculos || []).filter((v) => !v.turmas?.dono_id).map((v) => v.turma_id)).size}</td>
            <td><span className={'etq ' + (p.situacao === 'Ativo' ? 'ok' : 'pend')}>{p.situacao}</span></td></tr>
        ))}</tbody>
      </table>
      {!lista.length && <p>Nenhum professor cadastrado ainda. Use "+ Novo professor".</p>}
    </section>
  )
}
