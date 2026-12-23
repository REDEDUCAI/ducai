import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { minhasEscolas, modoDe, rotuloVinculo } from '../lib/modo'

// Ideb das escolas do professor (dado público do INEP, tabela ideb_escolas). Mesma ordem dos valores gravados.
const ANOS = [2017, 2019, 2021, 2023, 2025]
const ETAPAS = [['iniciais', 'Anos iniciais (1º ao 5º ano)'], ['finais', 'Anos finais (6º ao 9º ano)'], ['medio', 'Ensino Médio']]
const FONTE = 'https://www.gov.br/inep/pt-br/areas-de-atuacao/pesquisas-estatisticas-e-indicadores/ideb/resultados'
const nota = (v) => (v == null ? '--' : Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 1 }))

export default function Indicadores() {
  const { perfil } = useSessao()
  const autonomo = modoDe(perfil) === 'autonomo'
  const [escolas, setEscolas] = useState(null)
  const [erro, setErro] = useState('')
  useEffect(() => {
    (async () => {
      let lista = await minhasEscolas(perfil)
      if (!autonomo) lista = lista.filter((e) => e.id === perfil.escola_id)
      const ids = lista.map((e) => e.id)
      // A escola vinculada vem do perfil sem o código INEP
      const { data: codigos, error: e1 } = ids.length ? await supabase.from('escolas').select('id,inep').in('id', ids) : { data: [] }
      const inep = Object.fromEntries((codigos || []).map((c) => [c.id, c.inep]))
      const cods = Object.values(inep).filter(Boolean)
      const { data, error: e2 } = cods.length ? await supabase.from('ideb_escolas').select('*').in('inep', cods) : { data: [] }
      if (e1 || e2) setErro('Não foi possível carregar os indicadores. Tente de novo em instantes.')
      setEscolas(lista.map((e) => ({ ...e, ideb: (data || []).find((d) => d.inep === inep[e.id]) })))
    })()
  }, [perfil.id, perfil.escola_id, autonomo])

  return (
    <section>
      <div className="topo-pagina">
        <h2>Indicadores da escola</h2>
        <p className="dica">Ideb (Índice de Desenvolvimento da Educação Básica), de 0 a 10, divulgado a cada dois anos.</p>
      </div>
      {erro && <p className="aviso">{erro}</p>}
      {!escolas && <p>Carregando...</p>}
      {escolas && !escolas.length && <p>Você ainda não escolheu uma escola. <Link className="botao" to="/vinculo">Adicionar escola</Link></p>}
      {!erro && escolas?.map((e) => {
        const etapas = ETAPAS.filter(([k]) => e.ideb?.[k])
        return (
          <div key={e.id} className="ideb-escola">
            <h3>{rotuloVinculo(e)}</h3>
            {!etapas.length ? <p className="dica">O INEP não divulgou Ideb para esta escola nas edições de 2017 a 2025.</p> : (
              <div className="rolagem"><table>
                <thead><tr><th>Etapa</th>{ANOS.map((a) => <th key={a}>{a}</th>)}</tr></thead>
                <tbody>{etapas.map(([k, t]) => <tr key={k}><td>{t}</td>{ANOS.map((a, i) => <td key={a}>{i === ANOS.length - 1 ? <b>{nota(e.ideb[k][i])}</b> : nota(e.ideb[k][i])}</td>)}</tr>)}</tbody>
              </table></div>)}
            <p className="dica">Fonte: INEP/MEC, Ideb 2025 por escola. "--" significa que não houve resultado divulgado naquele ano.</p>
          </div>)
      })}
      <p className="dica">Os resultados do Paebes por escola são restritos às equipes da rede na plataforma da SEDU e, por isso, não aparecem aqui.</p>
      <p><a className="botao" href={FONTE} target="_blank" rel="noreferrer">Ver no site do INEP</a></p>
    </section>
  )
}
