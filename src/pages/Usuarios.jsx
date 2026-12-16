import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'

const PAPEIS = { pendente: 'Aguardando liberação', professor: 'Professor', pedagogo: 'Pedagogo', admin: 'Administrador' }

export default function Usuarios() {
  const { perfil } = useSessao()
  const admin = perfil.papel === 'admin'
  const [lista, setLista] = useState([])
  const [escolas, setEscolas] = useState([])
  const [msg, setMsg] = useState('')

  async function carregar() {
    const [u, e] = await Promise.all([
      supabase.from('perfis').select('id,nome,email,papel,escola_id').order('criado_em', { ascending: false }),
      supabase.from('escolas').select('id,nome').order('nome'),
    ])
    setLista(u.data || []); setEscolas(e.data || [])
  }
  useEffect(() => { carregar() }, [])

  async function definir(u, papel, escola) {
    const { error } = await supabase.rpc('definir_perfil', { usuario: u.id, novo_papel: papel, escola: escola || null })
    setMsg(error ? 'Erro: ' + error.message : 'Perfil atualizado.')
    if (!error) carregar()
  }

  const opcoes = admin ? Object.keys(PAPEIS) : ['pendente', 'professor']
  return (
    <section>
      <h2>Usuários</h2>
      <table>
        <thead><tr><th>Nome</th><th>E-mail</th><th>Perfil</th>{admin && <th>Escola</th>}</tr></thead>
        <tbody>
          {lista.filter((u) => u.id !== perfil.id).map((u) => (
            <tr key={u.id}>
              <td>{u.nome}</td><td>{u.email}</td>
              <td>
                <select value={u.papel} disabled={!opcoes.includes(u.papel)}
                  onChange={(e) => definir(u, e.target.value, admin ? u.escola_id : perfil.escola_id)}>
                  {Object.entries(PAPEIS).map(([k, n]) => <option key={k} value={k} disabled={!opcoes.includes(k)}>{n}</option>)}
                </select>
              </td>
              {admin && (
                <td>
                  <select value={u.escola_id || ''} onChange={(e) => definir(u, u.papel, e.target.value)}>
                    <option value="">Sem escola</option>
                    {escolas.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
                  </select>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {msg && <p className="aviso">{msg}</p>}
    </section>
  )
}
