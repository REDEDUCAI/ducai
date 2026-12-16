import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { minhasEscolas } from '../lib/modo'

// Escolas onde o professor atua de forma autônoma (sem vínculo de rede)
export default function MinhasEscolas() {
  const { perfil } = useSessao()
  const [lista, setLista] = useState([])
  const [busca, setBusca] = useState('')
  const [achadas, setAchadas] = useState([])
  const [nova, setNova] = useState(null)
  const [msg, setMsg] = useState('')

  const carregar = () => minhasEscolas(perfil).then(setLista)
  useEffect(() => { carregar() }, [])
  useEffect(() => {
    const t = busca.replace(/[,()%*]/g, ' ').trim()
    if (t.length < 3) return setAchadas([])
    const filtro = /^\d+$/.test(t) ? `inep.eq.${t}` : `nome.ilike.%${t}%,municipio.ilike.%${t}%`
    const h = setTimeout(() => supabase.from('escolas').select('id,nome,inep,municipio,uf').or(filtro).order('nome').limit(15).then(({ data }) => setAchadas(data || [])), 300)
    return () => clearTimeout(h)
  }, [busca])

  async function adicionar(e) {
    const { error } = await supabase.from('atuacoes').insert({ perfil_id: perfil.id, escola_id: e.id })
    setMsg(error ? 'Erro: ' + (error.code === '23505' ? 'esta escola já está na sua lista.' : error.message) : `${e.nome} adicionada.`)
    setBusca(''); carregar()
  }
  async function remover(e) {
    const { error } = await supabase.from('atuacoes').delete().eq('perfil_id', perfil.id).eq('escola_id', e.id)
    setMsg(error ? 'Erro: ' + error.message : `${e.nome} removida da sua lista.`); carregar()
  }
  async function cadastrar(ev) {
    ev.preventDefault()
    if (!nova.nome.trim() || !nova.municipio.trim()) return setMsg('Informe o nome da escola e o município.')
    const r = await supabase.from('escolas').insert({ nome: nova.nome.trim(), inep: nova.inep.trim() || null, municipio: nova.municipio.trim(), uf: nova.uf, modo: 'avulsa', criado_por: perfil.id }).select().single()
    if (r.error) return setMsg('Erro: ' + (r.error.code === '23505' ? 'já existe escola com este INEP. Procure pela busca acima.' : r.error.message))
    setNova(null); adicionar(r.data)
  }

  return (
    <section>
      <h2>Minhas escolas</h2>
      <p className="dica">Escolas onde você trabalha de forma autônoma, sem vínculo de rede na DUCAI. Nelas você cria as suas turmas e produz os seus planos e materiais.</p>
      <div className="bloco b-azul">
        <h3>+ Adicionar escola</h3>
        <input className="largo" placeholder="Procure pelo nome, município ou código INEP" value={busca} onChange={(e) => setBusca(e.target.value)} />
        {achadas.map((e) => (
          <div key={e.id} className="linha"><span>{e.nome}{e.municipio && ` · ${e.municipio}/${e.uf}`}{e.inep && ` · INEP ${e.inep}`}</span><button className="link" onClick={() => adicionar(e)}>Adicionar</button></div>
        ))}
        {busca.trim().length >= 3 && !achadas.length && <p className="dica">Nenhuma escola encontrada.</p>}
        {!nova ? <p><button className="link" onClick={() => setNova({ nome: '', inep: '', municipio: '', uf: 'ES' })}>Não encontrou? Cadastrar a escola</button></p> : (
          <form className="linha" onSubmit={cadastrar}>
            <input placeholder="Nome da escola" value={nova.nome} onChange={(e) => setNova({ ...nova, nome: e.target.value })} />
            <input placeholder="Código INEP (opcional)" value={nova.inep} onChange={(e) => setNova({ ...nova, inep: e.target.value })} />
            <input placeholder="Município" value={nova.municipio} onChange={(e) => setNova({ ...nova, municipio: e.target.value })} />
            <input placeholder="UF" maxLength={2} style={{ width: '4rem' }} value={nova.uf} onChange={(e) => setNova({ ...nova, uf: e.target.value.toUpperCase() })} />
            <button>Cadastrar e adicionar</button>
          </form>
        )}
      </div>
      <table>
        <thead><tr><th>Escola</th><th>Município</th><th>INEP</th><th></th></tr></thead>
        <tbody>{lista.map((e) => (
          <tr key={e.id}><td><b>{e.nome}</b>{e.vinculada && <small> · escola da sua rede</small>}</td><td>{e.municipio ? `${e.municipio}/${e.uf}` : ''}</td><td>{e.inep}</td>
            <td>{!e.vinculada && <button className="link" onClick={() => remover(e)}>Remover</button>}</td></tr>
        ))}</tbody>
      </table>
      {!lista.length && <p className="dica">Nenhuma escola ainda. Adicione acima as escolas onde você atua.</p>}
      {msg && <p className="aviso">{msg}</p>}
    </section>
  )
}
