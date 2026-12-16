import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { TURNOS } from '../lib/turnos'
import { useSessao } from '../lib/sessao'

const PAPEIS = { pendente: 'Aguardando autorização', professor: 'Professor', pedagogo: 'Pedagogo', admin: 'Administrador' }

export default function Usuarios() {
  const { perfil } = useSessao()
  const [lista, setLista] = useState([])
  const [escolas, setEscolas] = useState([])
  const [comps, setComps] = useState({})
  const [msg, setMsg] = useState('')

  async function turnos(u, t) {
    const lista = (u.turnos || []).includes(t) ? u.turnos.filter((x) => x !== t) : [...(u.turnos || []), t]
    const { error } = await supabase.rpc('definir_turnos', { usuario: u.id, lista })
    setMsg(error ? 'Erro: ' + error.message : 'Turnos salvos.'); if (!error) carregar()
  }
  async function carregar() {
    const [u, e, c] = await Promise.all([
      supabase.from('perfis').select('*').order('criado_em', { ascending: false }),
      supabase.from('escolas').select('id,nome').order('nome'),
      supabase.from('componentes').select('codigo,nome'),
    ])
    setLista(u.data || []); setEscolas(e.data || [])
    setComps(Object.fromEntries((c.data || []).map((x) => [x.codigo, x.nome])))
  }
  useEffect(() => { carregar() }, [])

  async function definir(u, papel, escola) {
    const { error } = await supabase.rpc('definir_perfil', { usuario: u.id, novo_papel: papel, escola: escola || null })
    setMsg(error ? 'Erro: ' + error.message : 'Perfil atualizado.')
    if (!error) carregar()
  }
  const nomeEscola = (id) => escolas.find((e) => e.id === id)?.nome || '—'
  const pendentes = lista.filter((u) => u.papel === 'pendente')
  const ativos = lista.filter((u) => u.papel !== 'pendente' && u.id !== perfil.id)

  return (
    <section>
      <h2>Aguardando autorização ({pendentes.length})</h2>
      <table>
        <thead><tr><th>Nome</th><th>E-mail</th><th>Função pedida</th><th>Escola</th><th>Componentes</th><th /></tr></thead>
        <tbody>
          {pendentes.map((u) => (
            <tr key={u.id}>
              <td>{u.nome}</td><td>{u.email}</td><td>{PAPEIS[u.funcao_solicitada] || '—'}</td>
              <td>{u.modo_trabalho === 'autonomo' && !u.escola_solicitada ? 'Uso individual (sem rede)' : nomeEscola(u.escola_solicitada)}</td>
              <td>{(u.componentes_solicitados || []).map((c) => comps[c] || c).join(', ')}</td>
              <td>
                <button disabled={!u.funcao_solicitada || (!u.escola_solicitada && u.modo_trabalho !== 'autonomo')}
                  onClick={() => definir(u, u.funcao_solicitada, u.escola_solicitada)}>Autorizar</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>Profissionais ativos</h2>
      <table>
        <thead><tr><th>Nome</th><th>E-mail</th><th>Perfil</th><th>Escola</th><th>Turno(s)</th></tr></thead>
        <tbody>
          {ativos.map((u) => (
            <tr key={u.id}>
              <td>{u.nome}</td><td>{u.email}</td>
              <td>
                <select value={u.papel} onChange={(e) => definir(u, e.target.value, u.escola_id)}>
                  {Object.entries(PAPEIS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}
                </select>
              </td>
              <td>
                <select value={u.escola_id || ''} onChange={(e) => definir(u, u.papel, e.target.value)}>
                  <option value="">Sem escola</option>
                  {escolas.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
                </select>
              </td>
              <td className="turnos-cel">{TURNOS.map((t) => (
                <label key={t} className="caixa"><input type="checkbox" checked={(u.turnos || []).includes(t)} onChange={() => turnos(u, t)} /> {t}</label>
              ))}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {msg && <p className="aviso">{msg}</p>}
    </section>
  )
}
