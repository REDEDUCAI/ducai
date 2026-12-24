import { ANO_LETIVO, ANOS_EF, SERIES_MEDIO, ETAPAS_EJA, nivelDaTurma, ehEja } from '../lib/ano'
import { disciplinasDaTurma } from '../lib/matriz'
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { TURNOS } from '../lib/turnos'
import { minhasEscolas, escolaAtiva, trilhaEstadual } from '../lib/modo'
import { Link } from 'react-router-dom'

const SERIES = { 'Ensino Fundamental': ANOS_EF.map((a) => a + 'º ano'), 'Ensino Médio (rede estadual)': SERIES_MEDIO, 'EJA (rede estadual)': ETAPAS_EJA }

const DEMO = 'DEMONSTRAÇÃO 6º ano'

// Turmas próprias do professor (uso individual): privadas, sem controle de trimestre e sem aprovação
export default function MinhasTurmas() {
  const { perfil } = useSessao()
  const [lista, setLista] = useState([])
  const [comps, setComps] = useState([])
  const [n, setN] = useState({ nome: '', serie: '6º ano', turno: perfil.turnos?.[0] || 'Matutino', semestre: 1, comps: [] })
  const [msg, setMsg] = useState('')
  const [verArq, setVerArq] = useState(false)
  const [escolas, setEscolas] = useState([])
  const [escola, setEscola] = useState('')
  const [comLogo, setComLogo] = useState([]) // redes que têm logo cadastrada
  const [sres, setSres] = useState([])
  useEffect(() => { supabase.from('superintendencias').select('nome,municipios').then(({ data }) => setSres(data || [])) }, [])

  async function carregar() {
    const [t, c] = await Promise.all([
      (escolaAtiva(perfil) ? supabase.from('turmas').select('id,nome,serie,turno,arquivada,timbre_rede,escolas(nome,rede_id,municipio,uf,redes(tipo)),vinculos(componentes(nome))').eq('dono_id', perfil.id).eq('escola_id', escolaAtiva(perfil)) : supabase.from('turmas').select('id,nome,serie,turno,arquivada,timbre_rede,escolas(nome,rede_id,municipio,uf,redes(tipo)),vinculos(componentes(nome))').eq('dono_id', perfil.id)).order('nome'),
      supabase.from('componentes').select('id,codigo,nome').order('nome'),
    ])
    setLista(t.data || []); setComps(c.data || [])
    const redes = [...new Set((t.data || []).map((x) => x.escolas?.rede_id).filter(Boolean))]
    if (redes.length) supabase.from('redes').select('id').in('id', redes).not('logo', 'is', null).then(({ data }) => setComLogo((data || []).map((x) => x.id)))
  }
  useEffect(() => { carregar(); minhasEscolas(perfil).then((l) => { setEscolas(l); if (l.length) setEscola(escolaAtiva(perfil) || l[0].id) }) }, [])

  async function criar(e) {
    e.preventDefault()
    if (!escola) return setMsg('Adicione primeiro uma escola em Minhas escolas.')
    if (!n.nome.trim() || !n.comps.length) return setMsg('Informe o nome da turma e marque pelo menos uma disciplina.')
    const t = await supabase.from('turmas').insert({ nome: n.nome.trim(), serie: n.serie, turno: n.turno, escola_id: escola, ano_letivo: ANO_LETIVO, dono_id: perfil.id, ...(eja ? { semestre: n.semestre } : {}) }).select().single()
    if (t.error) return setMsg('Erro: ' + (t.error.code === '23505' ? 'você já tem uma turma com esse nome.' : t.error.message))
    const v = await supabase.from('vinculos').insert(n.comps.map((c) => ({ professor_id: perfil.id, turma_id: t.data.id, componente_id: c })))
    setMsg(v.error ? 'Erro: ' + v.error.message : `Turma ${n.nome} criada. Clique em Abrir turma para incluir os alunos.`)
    setN({ ...n, nome: '', comps: [] }); carregar()
  }
  // Turma com alunos fictícios, para experimentar o diário e as provas antes de cadastrar os alunos de verdade
  async function demonstracao() {
    if (!escola) return setMsg('Adicione primeiro uma escola em Minhas escolas.')
    const t = await supabase.from('turmas').insert({ nome: DEMO, serie: '6º ano', turno: n.turno, escola_id: escola, ano_letivo: ANO_LETIVO, dono_id: perfil.id }).select().single()
    if (t.error) return setMsg('Erro: ' + (t.error.code === '23505' ? 'você já tem a turma de demonstração.' : t.error.message))
    const mat = comps.find((c) => c.codigo === 'MA')
    const v = await supabase.from('vinculos').insert({ professor_id: perfil.id, turma_id: t.data.id, componente_id: mat.id })
    const a = await supabase.from('alunos').insert(['Ana', 'Bruno', 'Carla', 'Daniel', 'Elisa'].map((nome, i) => ({ turma_id: t.data.id, nome: nome + ' (fictício)', numero: i + 1 })))
    const erro = v.error || a.error
    setMsg(erro ? 'Erro: ' + erro.message : `Turma de demonstração criada, com 5 alunos fictícios de ${mat.nome}. Quando não precisar mais, clique em Excluir.`)
    carregar()
  }
  async function arquivar(t) {
    const { error } = await supabase.from('turmas').update({ arquivada: !t.arquivada }).eq('id', t.id)
    setMsg(error ? 'Erro: ' + error.message : t.arquivada ? `Turma ${t.nome} reativada.` : `Turma ${t.nome} arquivada. Planos, provas e alunos continuam guardados.`); carregar()
  }
  async function timbre(t) {
    const { error } = await supabase.from('turmas').update({ timbre_rede: !t.timbre_rede }).eq('id', t.id)
    setMsg(error ? 'Erro: ' + error.message : ''); carregar()
  }
  async function excluir(t) {
    if (!window.confirm(`Excluir a turma ${t.nome}? Os planos, as provas, o diário e os alunos dela serão apagados e não poderão ser recuperados. Para guardar tudo, cancele e use "Arquivar".`)) return
    const { error } = await supabase.from('turmas').delete().eq('id', t.id)
    setMsg(error ? 'Erro: ' + error.message : `Turma ${t.nome} excluída.`); carregar()
  }
  // A série e o turno decidem as disciplinas mostradas (matriz da SEDU); trocar de série limpa as que não cabem mais
  const eja = ehEja(nivelDaTurma(n))
  const compsDe = (t) => { const cod = disciplinasDaTurma(t); return comps.filter((c) => cod.includes(c.codigo)).sort((a, b) => cod.indexOf(a.codigo) - cod.indexOf(b.codigo)) }
  const mudaSerie = (campo) => { const t = { ...n, ...campo }; const ok = compsDe(t).map((c) => c.id); setN({ ...t, comps: t.comps.filter((x) => ok.includes(x)) }) }
  const marca = (id) => setN({ ...n, comps: n.comps.includes(id) ? n.comps.filter((x) => x !== id) : [...n.comps, id] })

  return (
    <section>
      <div className="topo-pagina">
        <h2>Minhas turmas</h2>
        <p className="dica">Turmas da sua Conta Pessoal. As habilidades vão do 1º ao 9º ano, da 1ª à 3ª série do Ensino Médio e na EJA, da 5ª à 8ª etapa e no Médio; o banco de questões, por enquanto, do 6º ao 9º ano (nos outros, crie as suas questões). Só você vê estas turmas; os planos delas ficam livres, sem abertura de trimestre e sem aprovação do pedagogo.
          {' '}As turmas da rede, com acompanhamento do pedagogo, ficam no modo Rede.</p>
      </div>
      <form className="bloco b-azul" onSubmit={criar}>
        <h3>+ Nova turma</h3>
        {!escolas.length && <p className="aviso">Você ainda não tem escolas. <Link to="/vinculo">Adicione em Minhas escolas</Link>.</p>}
        <div className="linha campos-turma">
          {escolas.length > 0 && <select value={escola} onChange={(e) => setEscola(e.target.value)} title="Escola">{escolas.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</select>}
          <input placeholder="Nome (ex.: 6º A ou 1ª M01)" value={n.nome} onChange={(e) => setN({ ...n, nome: e.target.value })} />
          <select value={n.serie} onChange={(e) => mudaSerie({ serie: e.target.value })} title="Ano, série ou etapa">{Object.entries(SERIES).map(([g, l]) => <optgroup key={g} label={g}>{l.map((s) => <option key={s}>{s}</option>)}</optgroup>)}</select>
          <select value={n.turno} onChange={(e) => mudaSerie({ turno: e.target.value })} title="Turno">{[...TURNOS, ...(nivelDaTurma(n) >= 10 ? ['Intermediário'] : [])].map((s) => <option key={s} value={s}>{s === 'Integral' ? 'Integral (tempo integral)' : s === 'Intermediário' ? 'Intermediário (integral parcial)' : s}</option>)}</select>
          {eja && <select value={n.semestre} onChange={(e) => setN({ ...n, semestre: Number(e.target.value) })} title="Semestre"><option value={1}>1º semestre</option><option value={2}>2º semestre</option></select>}
        </div>
        <p className="dica">Disciplinas que você leciona nesta turma:</p>
        <div className="linha">{compsDe(n).map((c) => <label key={c.id} className="caixa"><input type="checkbox" checked={n.comps.includes(c.id)} onChange={() => marca(c.id)} /> {c.nome}</label>)}</div>
        <div className="linha">
          <button>Criar turma</button>
          {!lista.some((t) => t.nome === DEMO) && <button type="button" className="link" onClick={demonstracao}>🧪 Criar turma de demonstração</button>}
        </div>
      </form>
      <table className="em-cartoes tab-turmas">
        <thead><tr><th>Turma</th><th>Escola</th><th>Série</th><th>Turno</th><th>Disciplinas</th>{comLogo.length > 0 && <th title="Plano de ensino e avaliações impressas">Logo da rede nos documentos</th>}<th></th></tr></thead>
        <tbody>{lista.filter((t) => !t.arquivada || verArq).map((t) => (
          <tr key={t.id}><td><b>{t.nome}</b>{t.arquivada && <> <span className="selo">Arquivada</span></>}</td><td>{t.escolas?.nome}{trilhaEstadual(t.escolas || {}, sres) && <><br /><small>{trilhaEstadual(t.escolas, sres)}</small></>}</td><td>{t.serie}</td><td>{t.turno}</td><td>{(t.vinculos || []).map((v) => v.componentes?.nome).join(', ')}</td>
            {comLogo.length > 0 && <td>{comLogo.includes(t.escolas?.rede_id) ? <label className="caixa" style={{ whiteSpace: 'nowrap' }}><input type="checkbox" style={{ width: 'auto' }} checked={t.timbre_rede} onChange={() => timbre(t)} /> Usar</label> : <small>rede sem logo</small>}</td>}
            <td><div className="acoes-turma">{!t.arquivada && <Link className="botao" to={'/turmas/' + t.id}>Abrir turma</Link>} <button className="link" onClick={() => arquivar(t)}>{t.arquivada ? 'Reativar' : 'Arquivar'}</button> <button className="link" onClick={() => excluir(t)}>Excluir</button></div></td></tr>
        ))}</tbody>
      </table>
      {lista.some((t) => t.arquivada) && <button className="link" onClick={() => setVerArq(!verArq)}>{verArq ? 'Ocultar arquivadas' : `Ver arquivadas (${lista.filter((t) => t.arquivada).length})`}</button>}
      {!lista.length && <p className="dica">Você ainda não criou turmas próprias.</p>}
      {msg && <p className="aviso">{msg}</p>}
    </section>
  )
}
