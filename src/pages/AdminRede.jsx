import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { perguntar } from '../lib/perguntar'
import { convidar } from '../lib/convite'
import { redePadrao } from '../lib/redes'

// Redes que o usuário administra: todas (admin da plataforma) ou as da sua Secretaria de Educação (gestão)
export function useRedes(perfil) {
  const [redes, setRedes] = useState([])
  useEffect(() => {
    if (perfil.papel === 'admin' && !perfil.papel_real) supabase.from('redes').select('id,nome,municipio,uf,tipo').order('nome').then(({ data }) => { const p = redePadrao(data || [], perfil); setRedes(p ? [p, ...data.filter((x) => x.id !== p.id)] : []) })
    else setRedes((perfil.semed || []).filter((s) => s.nivel === 'gestao').map((s) => ({ id: s.rede_id, nome: s.rede })))
  }, [])
  return redes
}
export function EscolheRede({ redes, rede, setRede }) {
  useEffect(() => { if (!rede && redes.length) setRede(redes[0].id) }, [redes])
  if (redes.length < 2) return null
  return <label className="campo">Rede<select value={rede} onChange={(e) => setRede(e.target.value)}>{redes.map((r) => <option key={r.id} value={r.id}>{r.nome}</option>)}</select></label>
}
const Msg = ({ m }) => m ? <p className={m.startsWith('Erro') ? 'aviso' : 'ok'}>{m}</p> : null

// Administração › Equipe da rede (estrutura gerencial acima das escolas)
export function Semed() {
  const { perfil } = useSessao()
  const redes = useRedes(perfil)
  const [rede, setRede] = useState('')
  const [lista, setLista] = useState([])
  const [f, setF] = useState({ email: '', setor: '', nivel: 'pedagogico' })
  const [msg, setMsg] = useState('')
  const ler = () => rede && supabase.from('semed_membros').select('perfil_id,setor,nivel,perfis!perfil_id(nome,email)').eq('rede_id', rede).order('setor').then(({ data }) => setLista(data || []))
  useEffect(() => { ler() }, [rede])
  async function adicionar() {
    const { error } = await supabase.rpc('semed_adicionar', { p_rede: rede, p_email: f.email, p_setor: f.setor, p_nivel: f.nivel })
    setMsg(error ? 'Erro: ' + error.message : 'Membro cadastrado na equipe da rede.'); if (!error) { setF({ ...f, email: '' }); ler() }
  }
  async function convidarEAdicionar() {
    const nome = await perguntar('Nome da pessoa convidada:'); if (!nome) return
    const erro = await convidar(f.email, nome)
    if (erro) return setMsg('Erro: ' + erro)
    await adicionar()
  }
  async function remover(id) {
    if (!confirm('Retirar esta pessoa da equipe da rede?')) return
    const { error } = await supabase.from('semed_membros').delete().eq('rede_id', rede).eq('perfil_id', id)
    setMsg(error ? 'Erro: ' + error.message : 'Retirado.'); ler()
  }
  return (
    <section>
      <div className="topo-pagina">
        <h2>Equipe da rede</h2>
        <p className="dica">A equipe da rede (estadual ou municipal) fica acima das escolas: vê e acompanha todas as escolas da rede. Escolas e profissionais de escola não veem outras escolas. Gestão: administra a rede (calendário, escolas, equipe, ano letivo). Pedagógico: acompanha as escolas como o pedagogo.</p>
        <EscolheRede redes={redes} rede={rede} setRede={setRede} />
      </div>
      <div className="cartao">
        <div className="linha">
          <label className="campo">E-mail da pessoa<input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
          <label className="campo">Setor<input value={f.setor} placeholder="Nome do setor na Secretaria" onChange={(e) => setF({ ...f, setor: e.target.value })} /></label>
          <label className="campo">Nível<select value={f.nivel} onChange={(e) => setF({ ...f, nivel: e.target.value })}><option value="pedagogico">Pedagógico</option><option value="gestao">Gestão</option></select></label>
        </div>
        <button disabled={!rede || !f.email || f.setor.trim().length < 2} onClick={adicionar}>Adicionar à equipe</button>
        {perfil.papel === 'admin' && <button className="link" disabled={!rede || !f.email || f.setor.trim().length < 2} onClick={convidarEAdicionar}>Ainda não tem conta? Convidar e adicionar</button>}
      </div>
      <Msg m={msg} />
      <table className="em-cartoes"><thead><tr><th>Nome</th><th>E-mail</th><th>Setor</th><th>Nível</th><th></th></tr></thead>
        <tbody>{lista.map((m) => <tr key={m.perfil_id}><td>{m.perfis?.nome}</td><td>{m.perfis?.email}</td><td>{m.setor}</td><td>{m.nivel === 'gestao' ? 'Gestão' : 'Pedagógico'}</td><td><button className="link" onClick={() => remover(m.perfil_id)}>Retirar</button></td></tr>)}</tbody></table>
    </section>
  )
}

// Administração › Ativar rede e escolas (puxam a estrutura do esqueleto central)
export function Ativacao() {
  const { perfil } = useSessao()
  const redes = useRedes(perfil)
  const admin = perfil.papel === 'admin' && !perfil.papel_real
  const [rede, setRede] = useState('')
  const [escolas, setEscolas] = useState([])
  const [inep, setInep] = useState('')
  const [nova, setNova] = useState({ nome: '', municipio: '', uf: 'ES', tipo: 'municipal', ano: new Date().getFullYear() + 1, dias: 7, t: [{}, {}, {}] })
  const [msg, setMsg] = useState('')
  const ler = () => rede && supabase.from('escolas').select('id,nome,inep,modo').eq('rede_id', rede).order('nome').then(({ data }) => setEscolas(data || []))
  useEffect(() => { ler() }, [rede])
  async function ativarRede() {
    const { error } = await supabase.rpc('ativar_rede', { p_nome: nova.nome, p_municipio: nova.municipio, p_uf: nova.uf, p_tipo: nova.tipo, p_ano: Number(nova.ano), p_trimestres: nova.t, p_dias_encerramento: Number(nova.dias) })
    setMsg(error ? 'Erro: ' + error.message : `Rede ${nova.nome} ativada com calendário de ${nova.ano}. Recarregue a página para vê-la na lista.`)
  }
  async function ativar(cod) {
    const { error } = await supabase.rpc('ativar_escola', { p_rede: rede, p_inep: cod })
    setMsg(error ? 'Erro: ' + error.message : 'Escola ativada: estrutura da escola criada a partir do modelo da rede.'); setInep(''); ler()
  }
  async function desativar(id) {
    if (!confirm('Desativar a escola na rede? Ela volta a ser avulsa (Conta Pessoal). Nada é apagado.')) return
    const { error } = await supabase.rpc('desativar_escola', { p_escola: id }); setMsg(error ? 'Erro: ' + error.message : 'Escola desativada.'); ler()
  }
  const mudaT = (i, k, v) => setNova({ ...nova, t: nova.t.map((x, j) => (j === i ? { ...x, [k]: v } : x)) })
  return (
    <section>
      <h2>Ativar rede e escolas</h2>
      {admin && <div className="cartao">
        <h3>Ativar uma nova rede</h3>
        <div className="linha">
          <label className="campo">Nome da rede<input value={nova.nome} placeholder="Ex.: Rede Municipal Anchieta" onChange={(e) => setNova({ ...nova, nome: e.target.value })} /></label>
          <label className="campo">Município<input value={nova.municipio} onChange={(e) => setNova({ ...nova, municipio: e.target.value })} /></label>
          <label className="campo">UF<input value={nova.uf} maxLength={2} style={{ width: '4rem' }} onChange={(e) => setNova({ ...nova, uf: e.target.value })} /></label>
          <label className="campo">Tipo<select value={nova.tipo} onChange={(e) => setNova({ ...nova, tipo: e.target.value })}><option value="municipal">Municipal</option><option value="estadual">Estadual</option><option value="privada">Privada</option><option value="outra">Outra</option></select></label>
          <label className="campo">Ano letivo<input type="number" value={nova.ano} style={{ width: '6rem' }} onChange={(e) => setNova({ ...nova, ano: e.target.value })} /></label>
          <label className="campo">Dias de encerramento<input type="number" value={nova.dias} style={{ width: '5rem' }} onChange={(e) => setNova({ ...nova, dias: e.target.value })} /></label>
        </div>
        <div className="linha">{nova.t.map((x, i) => <span key={i} className="campo"><b>{i + 1}º trimestre (calendário oficial)</b><span className="linha" style={{ margin: 0 }}><input type="date" value={x.inicio || ''} onChange={(e) => mudaT(i, 'inicio', e.target.value)} /><input type="date" value={x.fim || ''} onChange={(e) => mudaT(i, 'fim', e.target.value)} /></span></span>)}</div>
        <button disabled={!nova.nome || !nova.municipio || nova.t.some((x) => !x.inicio || !x.fim)} onClick={ativarRede}>Ativar rede</button>
        <p className="dica">Cria a rede com ano letivo, trimestres e calendário (rascunho). Depois, cadastre a equipe da rede e ative as escolas.</p>
      </div>}
      <EscolheRede redes={redes} rede={rede} setRede={setRede} />
      <div className="cartao">
        <h3>Ativar escola pelo código INEP</h3>
        <div className="linha"><input value={inep} placeholder="Código INEP (8 dígitos)" onChange={(e) => setInep(e.target.value.replace(/\D/g, ''))} /><button disabled={!rede || inep.length !== 8} onClick={() => ativar(inep)}>Ativar escola</button></div>
        <p className="dica">A escola sai do catálogo do Censo Escolar (INEP) e recebe a estrutura padrão da rede (direção, equipe pedagógica, secretaria, docência e apoio). Os dados de cada escola ficam separados das demais.</p>
      </div>
      <Msg m={msg} />
      <table className="em-cartoes"><thead><tr><th>Escola</th><th>INEP</th><th>Situação</th><th></th></tr></thead>
        <tbody>{escolas.map((e) => <tr key={e.id}><td>{e.nome}</td><td>{e.inep}</td><td>{e.modo === 'institucional' ? '✅ Ativa na rede' : 'Avulsa (Conta Pessoal)'}</td>
          <td>{e.modo === 'institucional' ? <button className="link" onClick={() => desativar(e.id)}>Desativar</button> : <button className="link" onClick={() => ativar(e.inep)} disabled={!e.inep}>Ativar</button>}</td></tr>)}</tbody></table>
    </section>
  )
}

// Administração › Ano letivo (ano ativo, encerramento em arquivo e abertura do próximo)
export function AnoLetivo() {
  const { perfil } = useSessao()
  const redes = useRedes(perfil)
  const admin = perfil.papel === 'admin' && !perfil.papel_real
  const [rede, setRede] = useState('')
  const [anos, setAnos] = useState([])
  const [pend, setPend] = useState({})
  const [msg, setMsg] = useState('')
  const ler = async () => {
    if (!rede) return
    const { data } = await supabase.from('anos_letivos').select('*').eq('rede_id', rede).order('ano', { ascending: false })
    setAnos(data || [])
    const p = {}
    for (const a of (data || []).filter((x) => x.situacao === 'aberto')) p[a.ano] = (await supabase.rpc('pendencias_ano', { p_rede: rede, p_ano: a.ano })).data || []
    setPend(p)
  }
  useEffect(() => { ler() }, [rede])
  async function encerrar(ano, forcar) {
    if (!confirm(`Encerrar o ano letivo ${ano}? Tudo dele vira arquivo, só para consulta.`)) return
    const { error } = await supabase.rpc('encerrar_ano_letivo', { p_rede: rede, p_ano: ano, p_forcar: !!forcar })
    setMsg(error ? 'Erro: ' + error.message : `Ano ${ano} encerrado e arquivado.`); ler()
  }
  async function abrir(ano) {
    const { error } = await supabase.rpc('abrir_ano_letivo', { p_rede: rede, p_ano: ano })
    setMsg(error ? 'Erro: ' + error.message : `Ano ${ano} aberto na rede. Cada escola faz a virada em Escola › Virada do ano letivo (secretaria escolar).`); ler()
  }
  async function reabrir(ano) {
    const motivo = await perguntar('Motivo da reabertura:'); if (!motivo) return
    const { error } = await supabase.rpc('reabrir_ano_letivo', { p_rede: rede, p_ano: ano, p_motivo: motivo })
    setMsg(error ? 'Erro: ' + error.message : `Ano ${ano} reaberto.`); ler()
  }
  const proximo = (anos[0]?.ano || new Date().getFullYear()) + 1
  return (
    <section>
      <div className="topo-pagina">
        <h2>Ano letivo</h2>
        <p className="dica">Cada ano letivo é separado. Ao encerrar, o ano vira arquivo (só consulta) e o próximo ano passa a ser o ano em uso. Para encerrar, todos os diários precisam do "Conferido" do pedagogo. Para abrir o próximo ano, cadastre antes os trimestres dele em Administração › Rede. Cada escola encerra o próprio ano e migra as turmas em Escola › Virada do ano letivo (secretaria escolar).</p>
        <EscolheRede redes={redes} rede={rede} setRede={setRede} />
      </div>
      <Msg m={msg} />
      <table className="em-cartoes"><thead><tr><th>Ano</th><th>Situação</th><th>Pendências</th><th></th></tr></thead>
        <tbody>{anos.map((a) => <tr key={a.ano}><td><b>{a.ano}</b></td>
          <td>{a.situacao === 'aberto' ? '🟢 Em uso' : `📁 Arquivo (encerrado em ${new Date(a.encerrado_em).toLocaleDateString('pt-BR')})`}</td>
          <td>{a.situacao === 'aberto' ? (pend[a.ano]?.length ? <details><summary>{pend[a.ano].length} diário(s) sem "Conferido"</summary><ul>{pend[a.ano].slice(0, 50).map((p, i) => <li key={i}>{p.escola} · {p.turma} · {p.componente} · {p.trimestre}º tri</li>)}</ul></details> : 'Nenhuma') : '—'}</td>
          <td>{a.situacao === 'aberto' ? <><button onClick={() => encerrar(a.ano)}>Encerrar e arquivar</button>{admin && pend[a.ano]?.length > 0 && <button className="link" onClick={() => encerrar(a.ano, true)}>Encerrar assim mesmo</button>}</>
            : admin && <button className="link" onClick={() => reabrir(a.ano)}>Reabrir</button>}</td></tr>)}</tbody></table>
      <div className="linha"><button disabled={!rede} onClick={() => abrir(proximo)}>Abrir o ano letivo {proximo}</button></div>
    </section>
  )
}
