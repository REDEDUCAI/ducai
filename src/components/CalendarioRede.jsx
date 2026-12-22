import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { TIPOS_EVENTO } from '../lib/planner'

const fmt = (d) => (d ? d.split('-').reverse().join('/') : '')

// Calendário anual da rede: a administração insere as datas oficiais e publica. Todas as escolas da rede (também no modo autônomo) passam a ver.
export default function CalendarioRede({ rede, ano }) {
  const [cal, setCal] = useState(null)
  const [evs, setEvs] = useState([])
  const [n, setN] = useState({ inicio: '', fim: '', titulo: '', tipo: 'feriado', municipio: '' })
  const [msg, setMsg] = useState('')
  async function carregar() {
    const [c, e] = await Promise.all([
      supabase.from('calendarios').select('*').eq('rede_id', rede).eq('ano_letivo', ano).maybeSingle(),
      supabase.from('calendario_eventos').select('*').eq('rede_id', rede).eq('ano_letivo', ano).order('inicio'),
    ])
    setCal(c.data); setEvs(e.data || [])
  }
  useEffect(() => { carregar() }, [rede, ano])
  async function garantir() { if (!cal) await supabase.from('calendarios').insert({ rede_id: rede, ano_letivo: ano }) }
  async function adicionar(e) {
    e.preventDefault()
    const fim = n.fim || n.inicio
    if (fim < n.inicio) return setMsg('O fim vem antes do início.')
    await garantir()
    const { error } = await supabase.from('calendario_eventos').insert({ rede_id: rede, ano_letivo: ano, inicio: n.inicio, fim, titulo: n.titulo.trim(), tipo: n.tipo, municipio: n.municipio.trim() || null })
    if (error) return setMsg('Erro: ' + error.message)
    setN({ ...n, inicio: '', fim: '', titulo: '' }); setMsg('Data incluída.'); carregar()
  }
  async function excluir(ev) { const { error } = await supabase.from('calendario_eventos').delete().eq('id', ev.id); setMsg(error ? 'Erro: ' + error.message : 'Data excluída.'); carregar() }
  async function publicar(sim) {
    await garantir()
    const { data: { user } } = await supabase.auth.getUser()
    const { error } = await supabase.from('calendarios').update(sim ? { situacao: 'publicado', publicado_em: new Date().toISOString(), publicado_por: user.id } : { situacao: 'rascunho' }).eq('rede_id', rede).eq('ano_letivo', ano)
    setMsg(error ? 'Erro: ' + error.message : sim ? `Calendário ${ano} publicado: todas as escolas da rede já veem estas datas no planner.` : 'Calendário voltou para rascunho e saiu do planner das escolas.'); carregar()
  }
  const publicado = cal?.situacao === 'publicado'
  return (
    <div className="bloco b-azul">
      <h3>🗓️ Calendário escolar {ano}: datas oficiais</h3>
      <p className="dica">Situação: <b>{publicado ? `Publicado em ${new Date(cal.publicado_em).toLocaleDateString('pt-BR')}` : 'Rascunho (as escolas ainda não veem)'}</b>{cal?.fonte ? ` · Fonte: ${cal.fonte}` : ''}</p>
      <p className="dica">Todo ano a administração insere e aprova o novo calendário. As escolas da rede, inclusive na Conta Pessoal, usam o calendário publicado. Datas locais (ex.: feriado municipal) valem só para as escolas do município indicado.</p>
      <table className="em-cartoes">
        <thead><tr><th>Data</th><th>Tipo</th><th>Descrição</th><th>Vale para</th><th /></tr></thead>
        <tbody>{evs.map((e) => <tr key={e.id}><td>{fmt(e.inicio)}{e.fim !== e.inicio ? ` a ${fmt(e.fim)}` : ''}</td><td>{TIPOS_EVENTO[e.tipo]}</td><td>{e.titulo}</td><td>{e.municipio ? 'Só ' + e.municipio : 'Toda a rede'}</td><td><button className="link" onClick={() => excluir(e)}>Excluir</button></td></tr>)}</tbody>
      </table>
      {!evs.length && <p className="dica">Nenhuma data cadastrada para {ano}.</p>}
      <form className="linha" onSubmit={adicionar}>
        <input type="date" value={n.inicio} onChange={(e) => setN({ ...n, inicio: e.target.value })} required title="Início" />
        <input type="date" value={n.fim} onChange={(e) => setN({ ...n, fim: e.target.value })} title="Fim (opcional)" />
        <select value={n.tipo} onChange={(e) => setN({ ...n, tipo: e.target.value })}>{Object.entries(TIPOS_EVENTO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <input placeholder="Descrição" value={n.titulo} onChange={(e) => setN({ ...n, titulo: e.target.value })} required />
        <input placeholder="Município (só para data local)" value={n.municipio} onChange={(e) => setN({ ...n, municipio: e.target.value })} title="Deixe em branco para valer em toda a rede" />
        <button>+ Incluir data</button>
      </form>
      <p>{publicado ? <button className="link" onClick={() => publicar(false)}>Voltar para rascunho</button> : <button className="verde" onClick={() => publicar(true)} disabled={!evs.length}>✓ Aprovar e publicar calendário {ano}</button>}</p>
      {msg && <p className="aviso">{msg}</p>}
    </div>
  )
}
