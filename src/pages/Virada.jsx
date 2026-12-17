import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'

// Virada do ano letivo da escola (secretaria escolar): encerrar o ano, migrar as turmas com os alunos,
// organizar (renomear, remanejar na mesma série, retidos, novas turmas) e consolidar, liberando para a equipe.
const Msg = ({ m }) => m ? <p className={m.startsWith('Erro') ? 'aviso' : 'ok'}>{m}</p> : null

export default function Virada() {
  const { perfil } = useSessao()
  const admin = perfil.papel === 'admin' && !perfil.papel_real
  const [escolas, setEscolas] = useState([])
  const [escola, setEscola] = useState('')
  useEffect(() => {
    let q = supabase.from('escolas').select('id,nome,rede_id').eq('modo', 'institucional').order('nome')
    if (!admin) {
      const redes = (perfil.semed || []).filter((s) => s.nivel === 'gestao').map((s) => s.rede_id)
      const ids = perfil.secretariaEscolas || []
      q = redes.length ? q.or(`rede_id.in.(${redes.join(',')}),id.in.(${(ids.length ? ids : ['00000000-0000-0000-0000-000000000000']).join(',')})`) : q.in('id', ids.length ? ids : ['00000000-0000-0000-0000-000000000000'])
    }
    q.then(({ data }) => { setEscolas(data || []); if (data?.length) setEscola(data[0].id) })
  }, [])
  return (
    <section>
      <h2>Virada do ano letivo</h2>
      <p className="dica">1) Encerre o ano da escola (todos os diários precisam do "Conferido" do pedagogo). 2) Migre as turmas para o ano seguinte: cada turma passa para a série seguinte com os alunos; o 9º ano conclui o Ensino Fundamental. 3) Organize: ajuste os nomes, remaneje alunos entre turmas da mesma série, leve os retidos para a série que cursaram e crie turmas novas. 4) Consolide: as turmas ficam liberadas para pedagogos e professores.</p>
      {escolas.length > 1 && <label className="campo">Escola<select value={escola} onChange={(e) => setEscola(e.target.value)}>{escolas.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</select></label>}
      {!escolas.length && <p className="aviso">Nenhuma escola disponível. A virada é feita pela secretaria escolar (cargo de secretaria em Estrutura da escola).</p>}
      {escola && <Escola key={escola} escola={escola} />}
    </section>
  )
}

function Escola({ escola }) {
  const [ano, setAno] = useState(null)
  const [sit, setSit] = useState({})
  const [pend, setPend] = useState([])
  const [msg, setMsg] = useState('')
  const ler = async () => {
    const a = (await supabase.rpc('ano_ativo_escola', { p_escola: escola })).data
    const { data } = await supabase.from('escola_anos').select('*').eq('escola_id', escola)
    setSit(Object.fromEntries((data || []).map((x) => [x.ano, x.situacao])))
    setPend(a ? (await supabase.rpc('pendencias_escola', { p_escola: escola, p_ano: a })).data || [] : [])
    setAno(a)
  }
  useEffect(() => { ler() }, [])
  if (!ano) return <p>Carregando...</p>
  async function encerrar() {
    if (!confirm(`Encerrar o ano letivo ${ano} desta escola? Tudo dele vira arquivo, só para consulta.`)) return
    const { error } = await supabase.rpc('encerrar_ano_escola', { p_escola: escola, p_ano: ano })
    setMsg(error ? 'Erro: ' + error.message : `Ano ${ano} encerrado e arquivado.`); ler()
  }
  async function migrar() {
    const { data, error } = await supabase.rpc('migrar_turmas', { p_escola: escola, p_ano: ano + 1 })
    setMsg(error ? 'Erro: ' + error.message : `${data} turma(s) migrada(s) para ${ano + 1} com os alunos. Organize e depois consolide.`); ler()
  }
  if (sit[ano] === 'preparacao') return <><Msg m={msg} /><Organizar escola={escola} ano={ano} onFim={ler} /></>
  if (sit[ano] === 'encerrado') return (
    <div className="cartao">
      <Msg m={msg} />
      <p>📁 O ano letivo <b>{ano}</b> desta escola está encerrado.</p>
      <button onClick={migrar}>Migrar as turmas para {ano + 1}</button>
      <p className="dica">A SEMED precisa ter aberto o ano {ano + 1} da rede, com os trimestres cadastrados.</p>
    </div>
  )
  return (
    <div className="cartao">
      <Msg m={msg} />
      <p>🟢 Ano em uso: <b>{ano}</b>{sit[ano] === 'aberto' ? ' (turmas consolidadas e liberadas)' : ''}.</p>
      {pend.length ? <details><summary className="aviso">{pend.length} diário(s) sem o "Conferido" do pedagogo</summary><ul>{pend.slice(0, 80).map((p, i) => <li key={i}>{p.turma} · {p.componente} · {p.trimestre}º tri</li>)}</ul></details>
        : <p className="ok">Todos os diários com lançamentos estão conferidos.</p>}
      <button disabled={pend.length > 0} onClick={encerrar}>Encerrar o ano letivo {ano} da escola</button>
    </div>
  )
}

function Organizar({ escola, ano, onFim }) {
  const [turmas, setTurmas] = useState(null)
  const [alunos, setAlunos] = useState([])
  const [nomes, setNomes] = useState({})
  const [novo, setNovo] = useState({})
  const [nt, setNt] = useState({ nome: '', serie: '', turno: 'Matutino' })
  const [msg, setMsg] = useState('')
  const ler = async () => {
    const { data: t } = await supabase.from('turmas').select('id,nome,serie,turno,liberada').eq('escola_id', escola).eq('ano_letivo', ano).is('dono_id', null).order('nome')
    const ids = (t || []).map((x) => x.id)
    const { data: a } = ids.length ? await supabase.from('alunos').select('id,numero,nome,turma_id').in('turma_id', ids).eq('ativo', true).order('numero').order('nome') : { data: [] }
    setTurmas(t || []); setAlunos(a || []); setNomes(Object.fromEntries((t || []).map((x) => [x.id, x.nome])))
  }
  useEffect(() => { ler() }, [])
  const feito = (error, ok) => { setMsg(error ? 'Erro: ' + error.message : ok); ler() }
  const renomear = async (id) => { const { error } = await supabase.rpc('renomear_turma', { p_turma: id, p_nome: nomes[id] }); feito(error, 'Nome alterado.') }
  const mover = async (al, dest) => { if (!dest) return; const { error } = await supabase.rpc('remanejar_aluno', { p_aluno: al, p_destino: dest }); feito(error, 'Aluno remanejado.') }
  const incluir = async (t) => {
    const nome = (novo[t] || '').trim(); if (nome.length < 3) return
    const num = Math.max(0, ...alunos.filter((a) => a.turma_id === t).map((a) => a.numero || 0)) + 1
    const { error } = await supabase.from('alunos').insert({ turma_id: t, nome, numero: num }); setNovo({ ...novo, [t]: '' }); feito(error, 'Matrícula incluída.')
  }
  const criar = async () => {
    if (!nt.nome.trim() || !nt.serie.trim()) return setMsg('Erro: informe o nome e a série da turma.')
    const { error } = await supabase.rpc('criar_turma_virada', { p_escola: escola, p_ano: ano, p_nome: nt.nome, p_serie: nt.serie, p_turno: nt.turno })
    if (!error) setNt({ ...nt, nome: '' }); feito(error, 'Turma criada.')
  }
  const consolidar = async () => {
    if (!confirm(`Consolidar as turmas de ${ano}? Elas ficam liberadas para pedagogos e professores, e a organização da virada se encerra.`)) return
    const { data, error } = await supabase.rpc('consolidar_turmas', { p_escola: escola, p_ano: ano })
    setMsg(error ? 'Erro: ' + error.message : `${data} turma(s) consolidada(s) e liberada(s) para a equipe.`); if (!error) onFim()
  }
  if (!turmas) return <p>Carregando...</p>
  return (
    <>
      <p>🛠️ Organização das turmas de <b>{ano}</b> (ainda não visíveis para pedagogos e professores).</p>
      <Msg m={msg} />
      <div className="grade-cartoes">{turmas.map((t) => {
        const da = alunos.filter((a) => a.turma_id === t.id)
        return (
          <div key={t.id} className="cartao">
            <div className="linha"><input value={nomes[t.id] || ''} onChange={(e) => setNomes({ ...nomes, [t.id]: e.target.value })} disabled={t.liberada} />
              {!t.liberada && nomes[t.id] !== t.nome && <button onClick={() => renomear(t.id)}>Salvar nome</button>}</div>
            <small>{t.serie} · {t.turno || '—'} · {da.length} aluno(s)</small>
            <table><tbody>{da.map((a) => <tr key={a.id}><td>{a.numero}</td><td>{a.nome}</td>
              <td><select value="" onChange={(e) => mover(a.id, e.target.value)}><option value="">Mover para…</option>
                {turmas.filter((x) => x.id !== t.id).map((x) => <option key={x.id} value={x.id}>{x.nome} ({x.serie})</option>)}</select></td></tr>)}</tbody></table>
            <div className="linha"><input placeholder="Nova matrícula: nome completo do aluno" value={novo[t.id] || ''} onChange={(e) => setNovo({ ...novo, [t.id]: e.target.value })} /><button className="link" onClick={() => incluir(t.id)}>+ Matricular</button></div>
          </div>
        )
      })}</div>
      <div className="cartao"><b>Nova turma</b>
        <div className="linha">
          <label className="campo">Nome<input placeholder="6º C" value={nt.nome} onChange={(e) => setNt({ ...nt, nome: e.target.value })} /></label>
          <label className="campo">Série<input placeholder="6º ano" value={nt.serie} onChange={(e) => setNt({ ...nt, serie: e.target.value })} /></label>
          <label className="campo">Turno<select value={nt.turno} onChange={(e) => setNt({ ...nt, turno: e.target.value })}>{['Matutino', 'Vespertino', 'Noturno', 'Integral'].map((x) => <option key={x}>{x}</option>)}</select></label>
          <button onClick={criar}>Criar turma</button>
        </div>
      </div>
      <p className="dica">Remanejamento: só para turma da mesma série; aluno retido vai para uma turma da série que cursou no ano anterior.</p>
      <button onClick={consolidar}>✓ Consolidar e liberar as turmas para a equipe</button>
    </>
  )
}
