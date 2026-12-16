import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

export default function Escolas() {
  const [lista, setLista] = useState([])
  const [redes, setRedes] = useState([])
  const [n, setN] = useState({ nome: '', inep: '', rede_id: '' })
  const [msg, setMsg] = useState('')

  async function carregar() {
    const [e, r] = await Promise.all([
      supabase.from('escolas').select('id,nome,inep,redes(nome)').order('nome'),
      supabase.from('redes').select('id,nome').order('nome'),
    ])
    setLista(e.data || []); setRedes(r.data || [])
  }
  useEffect(() => { carregar() }, [])

  async function criar(ev) {
    ev.preventDefault()
    const { error } = await supabase.from('escolas').insert({ nome: n.nome, inep: n.inep || null, rede_id: n.rede_id || null })
    setMsg(error ? 'Erro: ' + error.message : 'Escola cadastrada.')
    if (!error) { setN({ nome: '', inep: '', rede_id: '' }); carregar() }
  }

  return (
    <section>
      <h2>Escolas</h2>
      <form className="linha" onSubmit={criar}>
        <input placeholder="Nome da escola" value={n.nome} onChange={(e) => setN({ ...n, nome: e.target.value })} required />
        <input placeholder="Código INEP" value={n.inep} onChange={(e) => setN({ ...n, inep: e.target.value })} />
        <select value={n.rede_id} onChange={(e) => setN({ ...n, rede_id: e.target.value })}>
          <option value="">Rede</option>{redes.map((r) => <option key={r.id} value={r.id}>{r.nome}</option>)}
        </select>
        <button>Cadastrar escola</button>
      </form>
      <table>
        <thead><tr><th>Escola</th><th>INEP</th><th>Rede</th></tr></thead>
        <tbody>{lista.map((e) => <tr key={e.id}><td>{e.nome}</td><td>{e.inep}</td><td>{e.redes?.nome}</td></tr>)}</tbody>
      </table>
      {msg && <p className="aviso">{msg}</p>}
    </section>
  )
}
