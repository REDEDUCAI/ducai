import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import CampoCidade from './CampoCidade'
import { sreDe } from '../lib/modo'

const UFS = ['AC', 'AL', 'AM', 'AP', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MG', 'MS', 'MT', 'PA', 'PB', 'PE', 'PI', 'PR', 'RJ', 'RN', 'RO', 'RR', 'RS', 'SC', 'SE', 'SP', 'TO']

// Janela pequena: Estado › Cidade › Rede › Escola (catálogo do Censo Escolar/INEP).
// Rede estadual do ES: Estado › Rede › SEDU › Superintendência › Escola.
export default function AdicionarEscola({ onFechar, onAdicionada }) {
  const [uf, setUf] = useState('ES')
  const [cidades, setCidades] = useState([])
  const [cidade, setCidade] = useState('')
  const [rede, setRede] = useState('Municipal')
  const [escolas, setEscolas] = useState([])
  const [inep, setInep] = useState('')
  const [filtro, setFiltro] = useState('')
  const [msg, setMsg] = useState('')
  const [sres, setSres] = useState([]) // Superintendências Regionais (rede estadual do ES)
  const [sre, setSre] = useState('')
  const sedu = uf === 'ES' && rede === 'Estadual'

  useEffect(() => { setCidade(''); setCidades([]); supabase.rpc('catalogo_municipios', { p_uf: uf }).then(({ data }) => setCidades((data || []).map((x) => x.municipio))) }, [uf])
  useEffect(() => { supabase.from('superintendencias').select('nome,municipios').order('nome').then(({ data }) => setSres(data || [])) }, [])
  useEffect(() => {
    setInep(''); setEscolas([])
    const municipios = sedu ? cidades.filter((c) => sreDe(sres, c)?.nome === sre) : cidade ? [cidade] : []
    if (municipios.length) supabase.from('catalogo_escolas').select('inep,nome,localizacao,municipio').eq('uf', uf).in('municipio', municipios).eq('dependencia', rede).order('nome').limit(1000).then(({ data }) => setEscolas(data || []))
  }, [uf, cidade, rede, sre, sedu, cidades, sres])

  async function adicionar() {
    setMsg('Adicionando...')
    const { data, error } = await supabase.rpc('adicionar_escola_catalogo', { p_inep: inep })
    if (error) return setMsg('Erro: ' + error.message)
    onAdicionada(data)
  }
  const vis = escolas.filter((e) => !filtro || e.nome.toLowerCase().includes(filtro.toLowerCase()))
  useEffect(() => { if (vis.length === 1 && inep !== vis[0].inep) setInep(vis[0].inep) }, [vis.length, filtro])
  return (
    <div className="modal" onClick={(e) => e.target === e.currentTarget && onFechar()}>
      <div className="modal-caixa janela-escola">
        <h3>+ Adicionar escola</h3>
        <label>1. Estado<select value={uf} onChange={(e) => setUf(e.target.value)}>{UFS.map((u) => <option key={u}>{u}</option>)}</select></label>
        <label>2. Rede<select value={rede} onChange={(e) => setRede(e.target.value)}><option>Municipal</option><option>Estadual</option></select></label>
        {sedu ? <>
          <p className="dica">Estado do Espírito Santo › <b>SEDU</b> (Secretaria de Estado da Educação)</p>
          <label>3. Superintendência Regional<select value={sre} onChange={(e) => setSre(e.target.value)}><option value="">Escolha...</option>{sres.map((x) => <option key={x.nome}>{x.nome}</option>)}</select></label>
        </> : <label>3. Cidade<CampoCidade cidades={cidades} valor={cidade} onChange={setCidade} /></label>}
        {(sedu ? sre : cidade) && <label>4. Escola
          {escolas.length > 12 && <input placeholder="Filtrar pelo nome" value={filtro} onChange={(e) => setFiltro(e.target.value)} />}
          <div className="lista-escolas" role="listbox">
            {vis.map((e) => <button type="button" key={e.inep} role="option" aria-selected={inep === e.inep} className={inep === e.inep ? 'escolhida' : ''} onClick={() => setInep(e.inep)}>{inep === e.inep ? '✓ ' : ''}{e.nome}{sedu ? ` · ${e.municipio}` : ''}{e.localizacao === 'Rural' ? ' (rural)' : ''}</button>)}
          </div>
          {inep && <p className="escola-escolhida">✓ Escola selecionada: <b>{escolas.find((e) => e.inep === inep)?.nome}</b></p>}
          {!escolas.length && <small className="dica">Nenhuma escola {rede.toLowerCase()} em atividade {sedu ? 'nesta superintendência' : 'nesta cidade'}.</small>}
        </label>}
        <p className="dica">Fonte: Censo Escolar 2024 (INEP), escolas públicas em atividade.</p>
        {msg && <p className="aviso">{msg}</p>}
        <div className="linha"><button onClick={adicionar} disabled={!inep}>Adicionar</button><button className="link" onClick={onFechar}>Cancelar</button></div>
      </div>
    </div>
  )
}
