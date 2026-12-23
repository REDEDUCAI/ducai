import { ANO_LETIVO, colunaComps } from '../lib/ano'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'

export default function Turmas() {
  const { perfil } = useSessao()
  const gestor = perfil.papel === 'pedagogo' || perfil.papel === 'admin'
  // Quem define supervisor e orientador é a secretaria escolar (ou o admin); o pedagogo só consulta
  const defineEquipe = perfil.papel === 'admin' || perfil.secretaria
  const [turmas, setTurmas] = useState([])
  const [comps, setComps] = useState([])
  const [profs, setProfs] = useState([])
  const [pedagogos, setPedagogos] = useState([])
  const [vinc, setVinc] = useState([])
  const [nova, setNova] = useState({ nome: '', serie: '', turno: 'Matutino' })
  const [msg, setMsg] = useState('')

  async function carregar() {
    const [t, c, p, l] = await Promise.all([
      supabase.from('turmas').select('*').is('dono_id', null).eq('ano_letivo', ANO_LETIVO).order('nome'),
      supabase.from('componentes').select('*').eq(colunaComps(), true).order('nome'),
      gestor ? supabase.from('perfis').select('id,nome,email').eq('papel', 'professor').order('nome') : { data: [] },
      supabase.from('vinculos').select('id, perfis(nome,email), turmas(nome), componentes(nome)'),
    ])
    setTurmas(t.data || []); setComps(c.data || []); setProfs(p.data || []); setVinc(l.data || [])
    if (gestor || perfil.papel === 'admin' || perfil.secretaria) supabase.from('perfis').select('id,nome,email,papel').in('papel', ['pedagogo', 'admin']).order('nome').then(({ data }) => setPedagogos(data || []))
  }
  useEffect(() => { carregar() }, [])

  const erro = (r) => { setMsg(r.error ? 'Erro: ' + r.error.message : 'Salvo.'); if (!r.error) carregar() }

  async function criarTurma(e) {
    e.preventDefault()
    erro(await supabase.from('turmas').insert({ ...nova, escola_id: perfil.escola_id, ano_letivo: ANO_LETIVO }))
    setNova({ nome: '', serie: '', turno: 'Matutino' })
  }
  async function definirOrientador(turma, orientador_id) {
    erro(await supabase.from('turmas').update({ orientador_id: orientador_id || null }).eq('id', turma.id))
  }
  async function definirSupervisor(turma, pedagogo_id) {
    erro(await supabase.from('turmas').update({ pedagogo_id: pedagogo_id || null }).eq('id', turma.id))
  }

  return (
    <section>
      <div className="topo-pagina">
        <h2>Turmas {ANO_LETIVO}</h2>
        <p>Clique em uma turma para ver os alunos e os professores de cada disciplina.</p>
      </div>
      <ul className="grade">{turmas.map((t) => <li key={t.id}><Link to={`/turmas/${t.id}`}>{t.nome}<small>{t.turno}</small></Link></li>)}</ul>

      {/* Criar turma: só secretaria escolar e administração (travado no banco, migration 0283) */}
      {(perfil.papel === 'admin' || perfil.secretaria) && (
        <form className="linha" onSubmit={criarTurma}>
          <input placeholder="Nova turma (ex.: 6º C)" value={nova.nome} onChange={(e) => setNova({ ...nova, nome: e.target.value })} required />
          <input placeholder={colunaComps() === 'medio' ? 'Série (ex.: 1ª série)' : 'Série (ex.: 6º ano)'} value={nova.serie} onChange={(e) => setNova({ ...nova, serie: e.target.value })} />
          <select value={nova.turno} onChange={(e) => setNova({ ...nova, turno: e.target.value })}>
            <option>Matutino</option><option>Vespertino</option><option>Noturno</option><option>Integral</option>
          </select>
          <button>Adicionar turma</button>
        </form>
      )}

      {(gestor || perfil.secretaria) && (
        <>
          <h2>Pedagogo supervisor e orientador escolar de cada turma</h2>
          <p className="dica">Só o supervisor da turma aprova ou devolve os planos dela. O orientador escolar recebe as ocorrências e o relatório semanal da turma.{!defineEquipe && ' Quem define o supervisor e o orientador é a secretaria escolar.'}</p>
          <table className="em-cartoes">
            <thead><tr><th>Turma</th><th>Pedagogo supervisor</th><th>Pedagogo orientador escolar</th></tr></thead>
            <tbody>
              {turmas.map((t) => (
                <tr key={t.id}><td>{t.nome}</td><td>
                  <select disabled={!defineEquipe} value={t.pedagogo_id || ''} onChange={(e) => definirSupervisor(t, e.target.value)}>
                    <option value="">Sem supervisor</option>
                    {pedagogos.map((p) => <option key={p.id} value={p.id}>{p.nome || p.email}{p.papel === 'admin' ? ' (administrador)' : ''}</option>)}
                  </select>
                </td><td>
                  <select disabled={!defineEquipe} value={t.orientador_id || ''} onChange={(e) => definirOrientador(t, e.target.value)}>
                    <option value="">Sem orientador</option>
                    {pedagogos.map((p) => <option key={p.id} value={p.id}>{p.nome || p.email}{p.papel === 'admin' ? ' (administrador)' : ''}</option>)}
                  </select>
                </td></tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      {!gestor && (
        <>
          <h2>Minhas turmas</h2>
          <table><thead><tr><th>Turma</th><th>Disciplina</th></tr></thead>
            <tbody>{[...vinc].sort((a, b) => (a.turmas?.nome || "").localeCompare(b.turmas?.nome || "") || (a.componentes?.nome || "").localeCompare(b.componentes?.nome || "")).map((x) => <tr key={x.id}><td>{x.turmas?.nome}</td><td>{x.componentes?.nome}</td></tr>)}</tbody></table>
        </>
      )}
      {msg && <p className="aviso">{msg}</p>}
    </section>
  )
}
