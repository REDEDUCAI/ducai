import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

const UFS = ['AC', 'AL', 'AM', 'AP', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MG', 'MS', 'MT', 'PA', 'PB', 'PE', 'PI', 'PR', 'RJ', 'RN', 'RO', 'RR', 'RS', 'SC', 'SE', 'SP', 'TO']

// Janela pequena: Estado › Cidade › Rede › Escola (catálogo do Censo Escolar/INEP)
export default function AdicionarEscola({ onFechar, onAdicionada }) {
  const [uf, setUf] = useState('ES')
  const [cidades, setCidades] = useState([])
  const [cidade, setCidade] = useState('')
  const [rede, setRede] = useState('Municipal')
  const [escolas, setEscolas] = useState([])
  const [inep, setInep] = useState('')
  const [filtro, setFiltro] = useState('')
  const [msg, setMsg] = useState('')

  useEffect(() => { setCidade(''); setCidades([]); supabase.rpc('catalogo_municipios', { p_uf: uf }).then(({ data }) => setCidades((data || []).map((x) => x.municipio))) }, [uf])
  useEffect(() => {
    setInep(''); setEscolas([])
    if (cidade) supabase.from('catalogo_escolas').select('inep,nome,localizacao').eq('uf', uf).eq('municipio', cidade).eq('dependencia', rede).order('nome').limit(1000).then(({ data }) => setEscolas(data || []))
  }, [uf, cidade, rede])

  async function adicionar() {
    const { data, error } = await supabase.rpc('adicionar_escola_catalogo', { p_inep: inep })
    if (error) return setMsg('Erro: ' + error.message)
    onAdicionada(data)
  }
  const vis = escolas.filter((e) => !filtro || e.nome.toLowerCase().includes(filtro.toLowerCase()))
  return (
    <div className="modal" onClick={(e) => e.target === e.currentTarget && onFechar()}>
      <div className="modal-caixa janela-escola">
        <h3>+ Adicionar escola</h3>
        <label>1. Estado<select value={uf} onChange={(e) => setUf(e.target.value)}>{UFS.map((u) => <option key={u}>{u}</option>)}</select></label>
        <label>2. Cidade<select value={cidade} onChange={(e) => setCidade(e.target.value)}><option value="">{cidades.length ? 'Escolha a cidade' : 'Carregando...'}</option>{cidades.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label>3. Rede<select value={rede} onChange={(e) => setRede(e.target.value)}><option>Municipal</option><option>Estadual</option></select></label>
        {cidade && <label>4. Escola
          {escolas.length > 12 && <input placeholder="Filtrar pelo nome" value={filtro} onChange={(e) => setFiltro(e.target.value)} />}
          <select size={Math.min(8, Math.max(3, vis.length))} value={inep} onChange={(e) => setInep(e.target.value)}>
            {vis.map((e) => <option key={e.inep} value={e.inep}>{e.nome}{e.localizacao === 'Rural' ? ' (rural)' : ''}</option>)}
          </select>
          {!escolas.length && <small className="dica">Nenhuma escola {rede.toLowerCase()} em atividade nesta cidade.</small>}
        </label>}
        <p className="dica">Fonte: Censo Escolar 2024 (INEP), escolas públicas em atividade.</p>
        {msg && <p className="aviso">{msg}</p>}
        <div className="linha"><button onClick={adicionar} disabled={!inep}>Adicionar</button><button className="link" onClick={onFechar}>Cancelar</button></div>
      </div>
    </div>
  )
}
