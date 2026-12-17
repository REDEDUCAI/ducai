import { ANO_LETIVO } from '../lib/ano'
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { TURNOS } from '../lib/turnos'
import { minhasEscolas, escolaAtiva } from '../lib/modo'
import { Link } from 'react-router-dom'

const SERIES = ['1º ano', '2º ano', '3º ano', '4º ano', '5º ano', '6º ano', '7º ano', '8º ano', '9º ano']

// Turmas próprias do professor (uso individual): privadas, sem controle de trimestre e sem aprovação
export default function MinhasTurmas() {
  const { perfil } = useSessao()
  const [lista, setLista] = useState([])
  const [comps, setComps] = useState([])
  const [n, setN] = useState({ nome: '', serie: '6º ano', turno: perfil.turnos?.[0] || 'Matutino', comps: [] })
  const [msg, setMsg] = useState('')
  const [escolas, setEscolas] = useState([])
  const [escola, setEscola] = useState('')

  async function carregar() {
    const [t, c] = await Promise.all([
      (escolaAtiva(perfil) ? supabase.from('turmas').select('id,nome,serie,turno,escolas(nome),vinculos(componentes(nome))').eq('dono_id', perfil.id).eq('escola_id', escolaAtiva(perfil)) : supabase.from('turmas').select('id,nome,serie,turno,escolas(nome),vinculos(componentes(nome))').eq('dono_id', perfil.id)).order('nome'),
      supabase.from('componentes').select('id,codigo,nome').order('nome'),
    ])
    setLista(t.data || []); setComps(c.data || [])
  }
  useEffect(() => { carregar(); minhasEscolas(perfil).then((l) => { setEscolas(l); if (l.length) setEscola(escolaAtiva(perfil) || l[0].id) }) }, [])

  async function criar(e) {
    e.preventDefault()
    if (!escola) return setMsg('Adicione primeiro uma escola em Minhas escolas.')
    if (!n.nome.trim() || !n.comps.length) return setMsg('Informe o nome da turma e marque pelo menos uma disciplina.')
    const t = await supabase.from('turmas').insert({ nome: n.nome.trim(), serie: n.serie, turno: n.turno, escola_id: escola, ano_letivo: ANO_LETIVO, dono_id: perfil.id }).select().single()
    if (t.error) return setMsg('Erro: ' + (t.error.code === '23505' ? 'você já tem uma turma com esse nome.' : t.error.message))
    const v = await supabase.from('vinculos').insert(n.comps.map((c) => ({ professor_id: perfil.id, turma_id: t.data.id, componente_id: c })))
    setMsg(v.error ? 'Erro: ' + v.error.message : `Turma ${n.nome} criada. Ela já aparece nos seus planos.`)
    setN({ ...n, nome: '', comps: [] }); carregar()
  }
  async function excluir(t) {
    const { error } = await supabase.from('turmas').delete().eq('id', t.id)
    setMsg(error ? 'Erro: ' + error.message : `Turma ${t.nome} excluída.`); carregar()
  }
  const marca = (id) => setN({ ...n, comps: n.comps.includes(id) ? n.comps.filter((x) => x !== id) : [...n.comps, id] })

  return (
    <section>
      <h2>Minhas turmas</h2>
      <p className="dica">Turmas para o seu uso individual. Só você as vê; os planos delas ficam livres, sem abertura de trimestre e sem aprovação do pedagogo.
        {' '}As turmas da rede, com acompanhamento do pedagogo, ficam no modo Rede.</p>
      <form className="bloco b-azul" onSubmit={criar}>
        <h3>+ Nova turma</h3>
        {!escolas.length && <p className="aviso">Você ainda não tem escolas. <Link to="/vinculo">Adicione em Minhas escolas</Link>.</p>}
        <div className="linha">
          {escolas.length > 0 && <select value={escola} onChange={(e) => setEscola(e.target.value)} title="Escola">{escolas.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</select>}
          <input placeholder="Nome (ex.: 6º A)" value={n.nome} onChange={(e) => setN({ ...n, nome: e.target.value })} />
          <select value={n.serie} onChange={(e) => setN({ ...n, serie: e.target.value })}>{SERIES.map((s) => <option key={s}>{s}</option>)}</select>
          <select value={n.turno} onChange={(e) => setN({ ...n, turno: e.target.value })}>{TURNOS.map((s) => <option key={s}>{s}</option>)}</select>
        </div>
        <p className="dica">Disciplinas que você leciona nesta turma:</p>
        <div className="linha">{comps.map((c) => <label key={c.id} className="caixa"><input type="checkbox" checked={n.comps.includes(c.id)} onChange={() => marca(c.id)} /> {c.nome}</label>)}</div>
        <button>Criar turma</button>
      </form>
      <table>
        <thead><tr><th>Turma</th><th>Escola</th><th>Série</th><th>Turno</th><th>Disciplinas</th><th></th></tr></thead>
        <tbody>{lista.map((t) => (
          <tr key={t.id}><td><b>{t.nome}</b></td><td>{t.escolas?.nome}</td><td>{t.serie}</td><td>{t.turno}</td><td>{(t.vinculos || []).map((v) => v.componentes?.nome).join(', ')}</td>
            <td><button className="link" onClick={() => excluir(t)}>Excluir</button></td></tr>
        ))}</tbody>
      </table>
      {!lista.length && <p className="dica">Você ainda não criou turmas próprias.</p>}
      {msg && <p className="aviso">{msg}</p>}
    </section>
  )
}
