import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'

export default function Turmas() {
  const { perfil } = useSessao()
  const gestor = perfil.papel === 'pedagogo' || perfil.papel === 'admin'
  const [turmas, setTurmas] = useState([])
  const [comps, setComps] = useState([])
  const [profs, setProfs] = useState([])
  const [pedagogos, setPedagogos] = useState([])
  const [vinc, setVinc] = useState([])
  const [nova, setNova] = useState({ nome: '', serie: '', turno: 'Matutino' })
  const [v, setV] = useState({ professor_id: '', turma_id: '', componente_id: '' })
  const [msg, setMsg] = useState('')

  async function carregar() {
    const [t, c, p, l] = await Promise.all([
      supabase.from('turmas').select('*').order('nome'),
      supabase.from('componentes').select('*').order('nome'),
      gestor ? supabase.from('perfis').select('id,nome,email').eq('papel', 'professor').order('nome') : { data: [] },
      supabase.from('vinculos').select('id, perfis(nome,email), turmas(nome), componentes(nome)'),
    ])
    setTurmas(t.data || []); setComps(c.data || []); setProfs(p.data || []); setVinc(l.data || [])
    if (gestor) supabase.from('perfis').select('id,nome,email,papel').in('papel', ['pedagogo', 'admin']).order('nome').then(({ data }) => setPedagogos(data || []))
  }
  useEffect(() => { carregar() }, [])

  const erro = (r) => { setMsg(r.error ? 'Erro: ' + r.error.message : 'Salvo.'); if (!r.error) carregar() }

  async function criarTurma(e) {
    e.preventDefault()
    erro(await supabase.from('turmas').insert({ ...nova, escola_id: perfil.escola_id, ano_letivo: 2027 }))
    setNova({ nome: '', serie: '', turno: 'Matutino' })
  }
  async function vincular(e) {
    e.preventDefault()
    erro(await supabase.from('vinculos').insert(v))
  }
  async function definirSupervisor(turma, pedagogo_id) {
    erro(await supabase.from('turmas').update({ pedagogo_id: pedagogo_id || null }).eq('id', turma.id))
  }
  async function remover(id) {
    if (window.confirm('Remover este vínculo?')) erro(await supabase.from('vinculos').delete().eq('id', id))
  }

  return (
    <section>
      <h2>Turmas 2027</h2>
      <p>Clique em uma turma para ver e cadastrar os alunos.</p>
      <ul className="grade">{turmas.map((t) => <li key={t.id}><Link to={`/turmas/${t.id}`}>{t.nome}<small>{t.turno} · ver alunos</small></Link></li>)}</ul>

      {gestor && (
        <form className="linha" onSubmit={criarTurma}>
          <input placeholder="Nova turma (ex.: 6º C)" value={nova.nome} onChange={(e) => setNova({ ...nova, nome: e.target.value })} required />
          <input placeholder="Série (ex.: 6º ano)" value={nova.serie} onChange={(e) => setNova({ ...nova, serie: e.target.value })} />
          <select value={nova.turno} onChange={(e) => setNova({ ...nova, turno: e.target.value })}>
            <option>Matutino</option><option>Vespertino</option><option>Noturno</option>
          </select>
          <button>Adicionar turma</button>
        </form>
      )}

      {gestor && (
        <>
          <h2>Pedagogo supervisor de cada turma</h2>
          <p className="dica">Só o supervisor da turma aprova ou devolve os planos dela.</p>
          <table>
            <thead><tr><th>Turma</th><th>Pedagogo supervisor</th></tr></thead>
            <tbody>
              {turmas.map((t) => (
                <tr key={t.id}><td>{t.nome}</td><td>
                  <select value={t.pedagogo_id || ''} onChange={(e) => definirSupervisor(t, e.target.value)}>
                    <option value="">Sem supervisor</option>
                    {pedagogos.map((p) => <option key={p.id} value={p.id}>{p.nome || p.email}{p.papel === 'admin' ? ' (administrador)' : ''}</option>)}
                  </select>
                </td></tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      <h2>{gestor ? 'Professores por turma e componente' : 'Minhas turmas'}</h2>
      {gestor && (
        <form className="linha" onSubmit={vincular}>
          <select value={v.professor_id} onChange={(e) => setV({ ...v, professor_id: e.target.value })} required>
            <option value="">Professor</option>{profs.map((p) => <option key={p.id} value={p.id}>{p.nome || p.email}</option>)}
          </select>
          <select value={v.turma_id} onChange={(e) => setV({ ...v, turma_id: e.target.value })} required>
            <option value="">Turma</option>{turmas.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
          </select>
          <select value={v.componente_id} onChange={(e) => setV({ ...v, componente_id: e.target.value })} required>
            <option value="">Componente</option>{comps.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
          <button>Vincular</button>
        </form>
      )}
      <table>
        <thead><tr><th>Professor</th><th>Turma</th><th>Componente</th>{gestor && <th />}</tr></thead>
        <tbody>
          {vinc.map((x) => (
            <tr key={x.id}>
              <td>{x.perfis?.nome || x.perfis?.email}</td><td>{x.turmas?.nome}</td><td>{x.componentes?.nome}</td>
              {gestor && <td><button className="link" onClick={() => remover(x.id)}>Remover</button></td>}
            </tr>
          ))}
        </tbody>
      </table>
      {msg && <p className="aviso">{msg}</p>}
    </section>
  )
}
