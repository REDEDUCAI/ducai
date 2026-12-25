import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import CampoCidade from './CampoCidade'

const UFS = ['AC', 'AL', 'AM', 'AP', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MG', 'MS', 'MT', 'PA', 'PB', 'PE', 'PI', 'PR', 'RJ', 'RN', 'RO', 'RR', 'RS', 'SC', 'SE', 'SP', 'TO']

// Estado e cidade, com as cidades do catálogo de escolas (Censo Escolar)
export default function UfCidade({ uf, cidade, onChange, opcional }) {
  const [cidades, setCidades] = useState([])
  useEffect(() => { setCidades([]); supabase.rpc('catalogo_municipios', { p_uf: uf }).then(({ data }) => setCidades((data || []).map((x) => x.municipio))) }, [uf])
  return (
    <>
      <label className="campo">Estado<select value={uf} onChange={(e) => onChange(e.target.value, '')}>{UFS.map((u) => <option key={u}>{u}</option>)}</select></label>
      <label className="campo">Cidade<CampoCidade cidades={cidades} valor={cidade} onChange={(c) => onChange(uf, c)} required={!opcional} /></label>
    </>
  )
}
