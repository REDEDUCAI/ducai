import { colunaComps } from '../lib/ano'
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { TURNOS } from '../lib/turnos'
import { useSessao } from '../lib/sessao'

const PAPEIS = { pendente: 'Aguardando autorização', professor: 'Professor', pedagogo: 'Pedagogo', admin: 'Administrador' }

export default function Usuarios() {
  const { perfil } = useSessao()
  const [lista, setLista] = useState([])
  const [escolas, setEscolas] = useState([])
  const [contest, setContest] = useState([])
  const [comps, setComps] = useState({})
  const [msg, setMsg] = useState('')

  async function turnos(u, t) {
    if (!window.confirm(`${(u.turnos || []).includes(t) ? 'Retirar' : 'Incluir'} o turno ${t} ${(u.turnos || []).includes(t) ? 'de' : 'para'} ${u.nome}?`)) return
    const lista = (u.turnos || []).includes(t) ? u.turnos.filter((x) => x !== t) : [...(u.turnos || []), t]
    const { error } = await supabase.rpc('definir_turnos', { usuario: u.id, lista })
    setMsg(error ? 'Erro: ' + error.message : 'Turnos salvos.'); if (!error) carregar()
  }
  async function carregar() {
    const [u, e, c, k, fi, ct] = await Promise.all([
      supabase.from('perfis').select('*').order('criado_em', { ascending: false }),
      supabase.from('escolas').select('id,nome').order('nome'),
      supabase.from('componentes').select('codigo,nome').eq(colunaComps(), true),
      supabase.rpc('usuarios_confirmacao'),
      supabase.from('fichas_professores').select('perfil_id,matricula').not('perfil_id', 'is', null),
      supabase.rpc('contestacoes_detalhe'),
    ])
    const conf = Object.fromEntries((k.data || []).map((x) => [x.id, x.confirmado]))
    const fichas = Object.fromEntries((fi.data || []).map((x) => [x.perfil_id, x.matricula || 'sem matrícula']))
    setLista((u.data || []).map((x) => ({ ...x, confirmado: conf[x.id], ficha: fichas[x.id] }))); setEscolas(e.data || []); setContest(ct.data || [])
    setComps(Object.fromEntries((c.data || []).map((x) => [x.codigo, x.nome])))
  }
  useEffect(() => { carregar() }, [])

  async function resolver(c, liberar) {
    const { error } = await supabase.rpc('resolver_contestacao', { p_id: c.id, p_liberar: liberar })
    setMsg(error ? 'Erro: ' + error.message : liberar ? `CPF liberado. Responda a ${c.email} orientando a fazer o cadastro.` : 'Contestação recusada.'); carregar()
  }
  async function definir(u, papel, escola) {
    const mudancas = [papel !== u.papel && `perfil: ${PAPEIS[papel]}`, (escola || null) !== (u.escola_id || null) && u.papel !== 'pendente' && `escola: ${escola ? nomeEscola(escola) : 'Sem escola'}`].filter(Boolean)
    if (mudancas.length && !window.confirm(`Alterar o cadastro de ${u.nome}?\n${mudancas.join('\n')}`)) return
    const { error } = await supabase.rpc('definir_perfil', { usuario: u.id, novo_papel: papel, escola: escola || null })
    setMsg(error ? 'Erro: ' + error.message : 'Perfil atualizado.')
    if (!error) carregar()
  }
  const nomeEscola = (id) => escolas.find((e) => e.id === id)?.nome || '—'
  const pendentes = lista.filter((u) => u.papel === 'pendente')
  const ativos = lista.filter((u) => u.papel !== 'pendente' && u.id !== perfil.id)

  const abertas = contest.filter((c) => c.status === 'aberta')
  const ident = (u) => <>
    {u.cpf_mascara ? <span className="selo ok">CPF {u.cpf_mascara}{u.cpf_status === 'regiao_coerente' ? ' · região ✓' : ''}</span> : <span className="selo alerta">sem CPF</span>}
    {u.confirmado === false && <span className="selo alerta">e-mail não confirmado</span>}
    {u.ficha && <span className="selo ok">ficha da escola ✓ ({u.ficha})</span>}
  </>
  return (
    <section className="usuarios">
      {abertas.length > 0 && <div className="bloco b-azul">
        <h3>⚠ Contestações de CPF ({abertas.length})</h3>
        {abertas.map((c) => (
          <div key={c.id} className="linha">
            <span><b>{c.nome}</b> ({c.email}) diz que o CPF {c.cpf_mascara} é dele(a). {c.conta_nome ? <>Conta que usa este CPF: <b>{c.conta_nome}</b> ({c.conta_email}).</> : 'Nenhuma conta usa este CPF agora.'} {c.mensagem && <i>“{c.mensagem}”</i>}</span>
            <button onClick={() => resolver(c, true)}>Liberar CPF</button><button className="link" onClick={() => resolver(c, false)}>Recusar</button>
          </div>
        ))}
      </div>}
      <h2>Aguardando autorização ({pendentes.length})</h2>
      <table className="em-cartoes">
        <thead><tr><th>Nome</th><th>E-mail</th><th>Função pedida</th><th>Escola</th><th>Componentes</th><th>Identificação</th><th /></tr></thead>
        <tbody>
          {pendentes.map((u) => (
            <tr key={u.id}>
              <td>{u.nome}</td><td>{u.email}</td><td>{PAPEIS[u.funcao_solicitada] || '—'}</td>
              <td>{u.modo_trabalho === 'autonomo' && !u.escola_solicitada ? 'Conta Pessoal (sem rede)' : nomeEscola(u.escola_solicitada)}</td>
              <td>{(u.componentes_solicitados || []).map((c) => comps[c] || c).join(', ')}</td>
              <td>{ident(u)}</td>
              <td>
                <button disabled={!u.funcao_solicitada || (!u.escola_solicitada && u.modo_trabalho !== 'autonomo') || u.confirmado === false || !u.cpf_mascara} title={u.confirmado === false ? 'Aguardando a pessoa confirmar o e-mail' : !u.cpf_mascara ? 'Aguardando a pessoa informar o CPF' : ''}
                  onClick={() => definir(u, u.funcao_solicitada, u.escola_solicitada)}>Autorizar</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>Profissionais ativos</h2>
      <table className="em-cartoes">
        <thead><tr><th>Nome</th><th>E-mail</th><th>Perfil</th><th>Escola</th><th>Turno(s)</th><th>Identificação</th></tr></thead>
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
              <td>{ident(u)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {msg && <p className="aviso">{msg}</p>}
    </section>
  )
}
