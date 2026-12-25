import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

// Avisos publicados pela administração, no topo da plataforma
export default function AvisosDoTopo() {
  const [lista, setLista] = useState([])
  useEffect(() => { supabase.from('avisos_gerais').select('id,texto').gte('ate', new Date().toLocaleDateString('sv-SE')).then(({ data }) => setLista(data || [])) }, [])
  return lista.map((a) => <div key={a.id} className="faixa-demo">📢 {a.texto}</div>)
}
