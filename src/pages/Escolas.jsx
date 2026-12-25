import { redePadrao } from '../lib/redes'
import { useSessao } from '../lib/sessao'
import { Fragment, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { administrarEscola } from '../lib/modo'

const MODOS = { institucional: 'Institucional', avulsa: 'Avulsa' }

// Escolas da rede: dados do Censo Escolar (INEP) e modo de uso
export default function Escolas() {
  const { perfil } = useSessao()
  const [lista, setLista] = useState([])
  const [redes, setRedes] = useState([])
  const [n, setN] = useState({ nome: '', inep: '', rede_id: '' })
  const [busca, setBusca] = useState('')
  const [redeF, setRedeF] = useState('')
  const [aberta, setAberta] = useState(null)
  const [censo, setCenso] = useState(null)
  const [novo, setNovo] = useState(false)
  const [msg, setMsg] = useState('')

  async function carregar() {
    const [e, r] = await Promise.all([
      supabase.from('escolas').select('id,nome,inep,modo,etapas,bairro,localizacao,endereco,cep,telefone,matriculas,docentes,turmas_censo,censo_ano,rede_id,redes(nome)').order('nome'),
      supabase.from('redes').select('id,nome,municipio,tipo').order('nome'),
    ])
    setLista(e.data || []); setRedes(r.data || []); if (!redeF && r.data?.length) setRedeF(redePadrao(r.data, perfil).id)
  }
  useEffect(() => { carregar() }, [])

  async function criar(ev) {
    ev.preventDefault()
    const { error } = await supabase.from('escolas').insert({ nome: n.nome, inep: n.inep || null, rede_id: n.rede_id || null })
    setMsg(error ? 'Erro: ' + error.message : 'Escola cadastrada.')
    if (!error) { setN({ nome: '', inep: '', rede_id: '' }); setNovo(false); carregar() }
  }
  async function mudarModo(e, modo) {
    if (!window.confirm(`Mudar ${e.nome} para o modo ${MODOS[modo].toLowerCase()}?`)) return
    const { error } = await supabase.from('escolas').update({ modo }).eq('id', e.id)
    setMsg(error ? 'Erro: ' + error.message : `${e.nome}: modo ${MODOS[modo].toLowerCase()}.`); if (!error) carregar()
  }
  async function abrir(e) {
    if (aberta === e.id) return setAberta(null)
    setAberta(e.id); setCenso(null)
    const { data } = await supabase.from('escolas').select('censo').eq('id', e.id).single()
    setCenso(data?.censo || {})
  }

  async function salvarDados(ev, e) {
    ev.preventDefault()
    const d = Object.fromEntries(new FormData(ev.currentTarget))
    if (!window.confirm(`Salvar os dados de ${e.nome}?`)) return
    const { error } = await supabase.from('escolas').update(d).eq('id', e.id)
    setMsg(error ? 'Erro: ' + error.message : 'Dados da escola salvos.'); if (!error) carregar()
  }

  const f = busca.toLowerCase()
  const vis = lista.filter((e) => !redeF || e.rede_id === redeF).filter((e) => !f || e.nome.toLowerCase().includes(f) || (e.inep || '').includes(f) || (e.bairro || '').toLowerCase().includes(f))
  const daRede = lista.filter((e) => !redeF || e.rede_id === redeF)
  const tot = (k) => daRede.reduce((s, e) => s + (e[k] || 0), 0).toLocaleString('pt-BR')
  return (
    <section>
      <p className="dica">Dados, logo e calendário da rede ficam em <a href="/rede">Rede</a>.</p>
      <div className="topo-pagina">
        <h2>Escolas da rede</h2>
        <p className="dica">{daRede.length} {daRede.length === 1 ? 'escola' : 'escolas'} · {tot('matriculas')} matrículas · {tot('docentes')} docentes. {daRede.some((e) => e.censo_ano) && `Fonte: Censo Escolar ${daRede.find((e) => e.censo_ano).censo_ano} (INEP, microdados), escolas em atividade.`}
          <br /><b>Institucional</b>: o trimestre é controlado pelo pedagogo. <b>Avulsa</b>: os professores usam a plataforma pela Conta Pessoal.</p>
        <div className="linha">
          <select value={redeF} onChange={(e) => setRedeF(e.target.value)} title="Rede">{redes.map((r) => <option key={r.id} value={r.id}>{r.nome}</option>)}<option value="">Todas as redes</option></select>
          <input className="largo" placeholder="Buscar por nome, INEP ou bairro" value={busca} onChange={(e) => setBusca(e.target.value)} />
          <button className="link" onClick={() => setNovo(!novo)}>+ Cadastrar escola fora do Censo</button>
        </div>
      </div>
      {novo && (
        <form className="linha" onSubmit={criar}>
          <input placeholder="Nome da escola" value={n.nome} onChange={(e) => setN({ ...n, nome: e.target.value })} required />
          <input placeholder="Código INEP" value={n.inep} onChange={(e) => setN({ ...n, inep: e.target.value })} />
          <select value={n.rede_id} onChange={(e) => setN({ ...n, rede_id: e.target.value })}>
            <option value="">Rede</option>{redes.map((r) => <option key={r.id} value={r.id}>{r.nome}</option>)}
          </select>
          <button>Cadastrar</button>
        </form>
      )}
      <table className="escolas em-cartoes">
        <thead><tr><th>Escola</th><th>INEP</th><th>Etapas</th><th>Bairro</th><th>Matrículas</th><th>Docentes</th><th>Modo</th></tr></thead>
        <tbody>{vis.map((e) => (
          <Fragment key={e.id}>
            <tr>
              <td><button className="link" onClick={() => abrir(e)}>{aberta === e.id ? '▾' : '▸'} {e.nome}</button></td>
              <td>{e.inep}</td><td>{(e.etapas || []).join(', ')}</td><td>{e.bairro}{e.localizacao === 'Rural' && ' (rural)'}</td>
              <td>{e.matriculas ?? ''}</td><td>{e.docentes ?? ''}</td>
              <td><select value={e.modo} className={'modo-' + e.modo} onChange={(x) => mudarModo(e, x.target.value)}>{Object.entries(MODOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></td>
            </tr>
            {aberta === e.id && (
              <tr><td colSpan={7} className="censo-det">
                <p>{e.modo === 'institucional' ? <button type="button" onClick={async () => setMsg(await administrarEscola(e.id))}>Administrar esta escola →</button> : <span className="dica">Para administrar, ative a escola em Redes e escolas › Ativar rede e escolas.</span>}</p>
                <form className="linha" onSubmit={(ev) => salvarDados(ev, e)}>
                  {[['nome', 'Nome'], ['bairro', 'Bairro'], ['endereco', 'Endereço'], ['cep', 'CEP'], ['telefone', 'Telefone']].map(([k, n]) => <label key={k} className="campo">{n}<input name={k} defaultValue={e[k] || ''} required={k === 'nome'} /></label>)}
                  <button>Salvar dados</button>
                </form>
                <div><b>Endereço:</b> {e.endereco}{e.cep && ` · CEP ${e.cep}`}{e.telefone && ` · Tel. ${e.telefone}`} · Localização: {e.localizacao} · Turmas (Censo): {e.turmas_censo ?? '-'}</div>
                {!censo ? <p>Carregando...</p> : (
                  <details><summary>Todos os dados do Censo ({Object.keys(censo).length} campos, códigos conforme o Dicionário de Dados do INEP)</summary>
                    <div className="censo-grade">{Object.entries(censo).map(([k, v]) => <div key={k}><small>{k}</small>{v}</div>)}</div>
                  </details>
                )}
              </td></tr>
            )}
          </Fragment>
        ))}</tbody>
      </table>
      {msg && <p className="aviso">{msg}</p>}
    </section>
  )
}
