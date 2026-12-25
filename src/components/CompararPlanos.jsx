import { useState } from 'react'
import { IC, Icone } from '../pages/Inicial'
import { supabase } from '../lib/supabase'

const PLANOS = [['gratis', 'Grátis'], ['pago', 'Básico'], ['premium', 'Premium']]
// Fazem parte de todos os planos (não são configuráveis em Planos e acessos)
const EM_TODOS = ['Plano trimestral e semanal', 'Frequência, conteúdos e notas', 'Correção das provas pelo celular']
const QUANTIDADES = ['escolas', 'turmas', 'provas_turma_trimestre', 'sala_atividades']

// vazio = sem limite; 0 = não incluído
function Celula({ v, quantidade }) {
  if (v === 0) return <span className="nao" role="img" aria-label="Não incluído">—</span>
  if (quantidade) return v === null ? 'Sem limite' : v
  return <span className="sim" role="img" aria-label="Incluído"><Icone d={IC.check} t={18} /></span>
}

export default function CompararPlanos() {
  const [aberta, setAberta] = useState(false)
  const [linhas, setLinhas] = useState(null)
  const [erro, setErro] = useState(false)
  async function abrir() {
    setAberta(!aberta)
    if (aberta || linhas) return
    setErro(false)
    const { data, error } = await supabase.from('planos_limites').select('recurso,nome,gratis,pago,premium,quantidade')
    if (error || !data?.length) return setErro(true)
    // Quantidades primeiro; depois do que mais planos incluem para o que menos incluem
    const peso = (l) => { const i = QUANTIDADES.indexOf(l.recurso); return i >= 0 ? i - 10 : (l.gratis === 0) + (l.pago === 0) }
    setLinhas(data.sort((a, b) => peso(a) - peso(b) || a.nome.localeCompare(b.nome, 'pt-BR')))
  }
  return (
    <>
      <div className="lp2-centro"><button className="lp2-btn lp2-comparar" aria-expanded={aberta} onClick={abrir}>{aberta ? 'Fechar comparação' : 'Comparar Planos'}</button></div>
      {aberta && (erro ? <p className="fc-intro" role="status">Não foi possível carregar a tabela. Tente novamente.</p> : !linhas ? <p className="fc-intro">Carregando...</p> :
        <div className="rolagem lp2-compara"><table>
          <thead><tr><th scope="col">Recurso</th>{PLANOS.map(([k, n]) => <th key={k} scope="col">{n}</th>)}</tr></thead>
          <tbody>
            {EM_TODOS.map((n) => <tr key={n}><th scope="row">{n}</th>{PLANOS.map(([k]) => <td key={k}><Celula v={null} /></td>)}</tr>)}
            {linhas.map((l) => <tr key={l.recurso}><th scope="row">{l.nome}</th>{PLANOS.map(([k]) => <td key={k}><Celula v={l[k]} quantidade={l.quantidade} /></td>)}</tr>)}
          </tbody>
        </table></div>)}
    </>
  )
}
