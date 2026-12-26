import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { TURNOS } from '../lib/turnos'
import { administrarEscola } from '../lib/modo'
import { convidar } from '../lib/convite'
import Turnstile, { temCaptcha } from '../components/Turnstile'
import { limparImagens } from '../lib/documentos'

// Retaguarda › Contas: lista única (Conta Pessoal e rede) e ficha da conta. Só dados da conta, nunca dados de alunos.
const PAPEIS = { pendente: 'Aguardando autorização', professor: 'Professor', pedagogo: 'Pedagogo', admin: 'Administrador' }
const PLANOS = { gratis: 'Grátis', pago: 'Básico', premium: 'Premium' }
const FILTROS = { todas: 'Todas as situações', novas: 'Novas (7 dias)', pendente: 'Aguardando autorização', confirmar: 'E-mail não confirmado', bloqueada: 'Bloqueadas' }
const ACESSOS = { todos: 'Qualquer data', recente: 'Nos últimos 30 dias', antigo: 'Há mais de 30 dias', nunca: 'Nunca entrou' }
const semAcento = (t) => t.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
const acessou = (c, k) => k === 'todos' || (k === 'nunca' ? !c.ultimo_acesso : !!c.ultimo_acesso && (k === 'recente') === (Date.now() - new Date(c.ultimo_acesso) <= 30 * 864e5))
const dia = (v) => (v ? new Date(v.length === 10 ? v + 'T12:00' : v).toLocaleDateString('pt-BR') : '—')
export const seteDias = () => new Date(Date.now() - 7 * 864e5).toISOString()
const selos = (c) => <>
  {c.bloqueado && <span className="selo alerta">bloqueada</span>}
  {!c.confirmado && <span className="selo alerta">e-mail não confirmado</span>}
  {c.papel === 'pendente' && <span className="selo alerta">aguardando</span>}
  {!c.bloqueado && c.confirmado && c.papel !== 'pendente' && <span className="selo ok">ativa</span>}
</>

// vista: 'rede' (contas das redes, por função), 'assinaturas' (Contas Pessoais, por plano) ou nada (todas)
const pedirNovaSenha = 'de redefinição de senha', pedirConfirmacao = 'de confirmação'
// Envia o e-mail e registra. Devolve null se a pessoa desistiu, ou { error } como as outras ações
async function enviarEmail(c, tipo, token) {
  if (temCaptcha && !token) return { error: { message: 'Aguarde a verificação "não sou robô" nesta página e tente de novo.' } }
  if (!window.confirm(`Enviar para ${c.email} o e-mail ${tipo === 'senha' ? pedirNovaSenha : pedirConfirmacao}?`)) return null
  const destino = location.origin + (tipo === 'senha' ? '/nova-senha' : '/entrar')
  const r = tipo === 'senha'
    ? await supabase.auth.resetPasswordForEmail(c.email, { redirectTo: destino, captchaToken: token || undefined })
    : await supabase.auth.resend({ type: 'signup', email: c.email, options: { emailRedirectTo: destino, captchaToken: token || undefined } })
  return r.error ? r : supabase.rpc('registrar_envio', { p_alvo: c.id, p_tipo: tipo })
}
const chamarPagamentos = async (body) => {
  const { data, error } = await supabase.functions.invoke('pagamentos', { body })
  if (!error) return { data }
  const j = await error.context?.json?.().catch(() => null)
  return { error: { message: j?.erro || 'Não foi possível falar com o serviço de pagamento.' } }
}
async function bloquear(c) {
  if (!window.confirm(c.bloqueado ? `Desbloquear ${c.email}? Uma cobrança no cartão que foi cancelada não volta sozinha.` : `Bloquear ${c.email}? A pessoa não consegue mais entrar e a cobrança no cartão, se houver, é cancelada. Nada é apagado.`)) return null
  const r = await supabase.rpc('bloquear_conta', { p_alvo: c.id, p_bloquear: !c.bloqueado })
  if (r.error || c.bloqueado) return r
  // O bloqueio vale mesmo que o Mercado Pago não responda
  const p = await chamarPagamentos({ acao: 'cancelar_conta', perfil: c.id })
  return p.error || p.data.falhas ? { aviso: 'Conta bloqueada, mas NÃO foi possível cancelar a cobrança no cartão. Cancele direto no Mercado Pago.' } : r
}
async function excluirConta(c) {
  const email = window.prompt(`Excluir a conta de ${c.nome || c.email} e os materiais pessoais dela? Não dá para desfazer.\nPara confirmar, digite o e-mail da conta:`)
  if (!email) return null
  // O servidor exclui e cancela a cobrança no cartão
  const r = await chamarPagamentos({ acao: 'excluir_conta', perfil: c.id, email })
  if (!r.error) await limparImagens(true).catch(() => {})
  if (r.data?.falhas) window.alert(`Conta excluída, mas NÃO foi possível cancelar a cobrança no cartão. Cancele no Mercado Pago a(s) assinatura(s): ${r.data.pendentes.join(', ')}`)
  return r
}

// "usaPessoal": usa a Conta Pessoal, mesmo que também tenha vínculo com escola ou rede
export async function listaDeContas() {
  const [l, u] = await Promise.all([supabase.rpc('contas_lista'), supabase.rpc('contas_uso_pessoal')])
  const usa = new Set(u.data || [])
  return { error: l.error || u.error, data: l.data?.map((c) => ({ ...c, usaPessoal: c.pessoal || usa.has(c.id) })) }
}

export default function Contas({ vista }) {
  const pessoais = vista === 'assinaturas'
  const { id } = useParams()
  const irPara = useNavigate()
  const [lista, setLista] = useState(null)
  const [contest, setContest] = useState([])
  const [params, setParams] = useSearchParams()
  const [f, setF] = useState({ busca: '', rede: '', escola: '', acesso: 'todos', ordem: 'nome', tipo: 'todas', funcao: 'todas', situacao: FILTROS[params.get('situacao')] ? params.get('situacao') : 'todas' })
  const [novas, setNovas] = useState(new Set())
  const [vinc, setVinc] = useState(null)
  const [token, setToken] = useState('')
  const [giro, setGiro] = useState(0)
  const [msg, setMsg] = useState('')

  async function carregar() {
    const [l, c, n] = await Promise.all([listaDeContas(), supabase.rpc('contestacoes_detalhe'), supabase.from('perfis').select('id').gte('criado_em', seteDias())])
    setNovas(new Set((n.data || []).map((x) => x.id)))
    if (l.error) setMsg('Erro: ' + l.error.message)
    setLista(l.data || []); setContest((c.data || []).filter((x) => x.status === 'aberta'))
  }
  useEffect(() => { carregar() }, [])
  useEffect(() => { if (vista === 'rede') carregarVinculos() }, [])
  async function carregarVinculos() {
    const r = await Promise.all([supabase.from('redes').select('id,nome').order('nome'), supabase.from('escolas').select('id,nome,rede_id,modo').not('rede_id', 'is', null).order('nome'),
      supabase.from('perfis').select('id,escola_id'), supabase.from('lotacoes').select('perfil_id,escola_id'), supabase.from('semed_membros').select('perfil_id,rede_id')])
    if (r.some((x) => x.error)) setMsg('Erro ao carregar redes e escolas. Atualize a página.')
    const [redes, escolas, perfis, lotacoes, equipe] = r.map((x) => x.data || [])
    setVinc({ redes, escolas, perfis, lotacoes, equipe })
  }
  async function comando(acao, ok) {
    const r = await acao()
    if (!r) return
    setMsg(r.error ? 'Erro: ' + r.error.message : r.aviso || ok)
    if (!r.error) { await carregar(); if (vista === 'rede') await carregarVinculos() }
  }
  async function email(c, tipo) {
    await comando(() => enviarEmail(c, tipo, token), 'E-mail enviado.')
    setToken(''); setGiro((g) => g + 1)
  }
  async function resolver(c, liberar) {
    const { error } = await supabase.rpc('resolver_contestacao', { p_id: c.id, p_liberar: liberar })
    setMsg(error ? 'Erro: ' + error.message : liberar ? `CPF liberado. Responda a ${c.email} orientando a fazer o cadastro.` : 'Contestação recusada.'); carregar()
  }
  if (!lista) return <p>Carregando...</p>
  if (id) {
    const c = lista.find((x) => x.id === id)
    return c ? <Ficha key={id} c={c} recarregar={carregar} /> : <p>Conta não encontrada. <Link to="/usuarios">Voltar</Link></p>
  }
  const q = semAcento(f.busca.trim())
  // Rede e escola escolhidas: contas ligadas a elas por escola, lotação ou equipe da rede
  const escolasDaRede = (vinc?.escolas || []).filter((e) => !f.rede || e.rede_id === f.rede)
  const ids = f.escola ? new Set([f.escola]) : f.rede ? new Set(escolasDaRede.map((e) => e.id)) : null
  const noLocal = ids && new Set([...vinc.perfis.filter((p) => ids.has(p.escola_id)).map((p) => p.id), ...vinc.lotacoes.filter((l) => ids.has(l.escola_id)).map((l) => l.perfil_id),
    ...(f.escola ? [] : vinc.equipe.filter((m) => m.rede_id === f.rede).map((m) => m.perfil_id))])
  const limpo = { busca: '', rede: '', escola: '', acesso: 'todos', ordem: 'nome', tipo: 'todas', funcao: 'todas', situacao: 'todas' }
  // Em Contas Pessoais o plano vem do endereço, para o menu abrir cada divisão como uma página
  const plano = pessoais && PLANOS[params.get('plano')] ? params.get('plano') : 'todos'
  // Divisões: por plano em Contas pessoais, por função em Usuários. O cartão filtra a lista.
  const comVinculo = new Set([...(vinc?.lotacoes || []), ...(vinc?.equipe || [])].map((x) => x.perfil_id))
  const base = pessoais ? lista.filter((c) => c.usaPessoal && c.papel !== 'admin') : vista === 'rede' ? lista.filter((c) => !c.pessoal || c.papel === 'admin' || c.papel === 'pendente' || comVinculo.has(c.id)) : lista
  const divisoes = pessoais
    ? [['todos', 'Contas Pessoais'], ...Object.entries(PLANOS).map(([k, n]) => [k, 'plano ' + n])]
    : [['todas', 'todas as contas'], ['admin', 'administradores'], ['pedagogo', 'pedagogos'], ['professor', 'professores'], ['pendente', 'aguardando autorização']]
  const contar = (k) => base.filter((c) => k === 'todos' || k === 'todas' || (pessoais ? c.plano : c.papel) === k).length
  const vistas = base.filter((c) => (plano === 'todos' || c.plano === plano) && (f.funcao === 'todas' || c.papel === f.funcao) && (!q || semAcento(`${c.nome || ''} ${c.email} ${c.escola || ''}`).includes(q))
    && (!noLocal || noLocal.has(c.id)) && acessou(c, f.acesso)
    && (f.tipo === 'todas' || (f.tipo === 'pessoal' ? c.usaPessoal : !c.pessoal))
    && (f.situacao === 'todas' || (f.situacao === 'novas' && novas.has(c.id)) || (f.situacao === 'pendente' && c.papel === 'pendente') || (f.situacao === 'confirmar' && !c.confirmado) || (f.situacao === 'bloqueada' && c.bloqueado)))
    .sort((a, b) => f.ordem === 'acesso' ? String(b.ultimo_acesso || '').localeCompare(String(a.ultimo_acesso || '')) : String(a.nome || a.email).localeCompare(String(b.nome || b.email), 'pt-BR'))
  return (
    <section className="usuarios">
      <div className="topo-pagina"><h2>{pessoais ? 'Contas · Assinaturas' + (plano === 'todos' ? '' : ' · Plano ' + PLANOS[plano]) : vista === 'rede' ? 'Contas · Rede' : 'Todas as contas'}</h2></div>
      <div className="retaguarda-cartoes ret-divisoes">
        {divisoes.map(([k, texto]) => <button key={k} type="button" className={'pe-card ok' + ((pessoais ? plano : f.funcao) === k ? ' marcado' : '')} onClick={() => pessoais ? setParams(k === 'todos' ? {} : { plano: k }) : setF({ ...f, funcao: k })}><b>{contar(k)}</b><span>{texto}</span></button>)}
      </div>
      {contest.length > 0 && <div className="bloco b-azul">
        <h3>⚠ Contestações de CPF ({contest.length})</h3>
        {contest.map((c) => (
          <div key={c.id} className="linha">
            <span><b>{c.nome}</b> ({c.email}) diz que o CPF {c.cpf_mascara} é dele(a). {c.conta_nome ? <>Conta que usa este CPF: <b>{c.conta_nome}</b> ({c.conta_email}).</> : 'Nenhuma conta usa este CPF.'}</span>
            <button onClick={() => resolver(c, true)}>Liberar CPF</button><button className="link" onClick={() => resolver(c, false)}>Recusar</button>
          </div>
        ))}
      </div>}
      <Convidar recarregar={carregar} />
      <div className="linha filtros-contas ret-filtros">
        <label className="campo">Buscar<input type="search" placeholder="Nome, e-mail ou escola" value={f.busca} onChange={(e) => setF({ ...f, busca: e.target.value })} /></label>
        {vista === 'rede' && <>
          <label className="campo">Rede<select value={f.rede} onChange={(e) => setF({ ...f, rede: e.target.value, escola: '' })}><option value="">Todas as redes</option>{vinc?.redes.map((r) => <option key={r.id} value={r.id}>{r.nome}</option>)}</select></label>
          <label className="campo">Escola<select value={f.escola} onChange={(e) => setF({ ...f, escola: e.target.value })}><option value="">Todas as escolas</option>{escolasDaRede.filter((e) => e.modo === 'institucional').map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</select></label>
        </>}
        {!vista && <label className="campo">Tipo<select value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value })}><option value="todas">Pessoal e rede</option><option value="pessoal">Conta Pessoal</option><option value="rede">Rede</option></select></label>}
        <label className="campo">Situação<select value={f.situacao} onChange={(e) => setF({ ...f, situacao: e.target.value })}>{Object.entries(FILTROS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
        <label className="campo">Último acesso<select value={f.acesso} onChange={(e) => setF({ ...f, acesso: e.target.value })}>{Object.entries(ACESSOS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
        <label className="campo">Ordenar por<select value={f.ordem} onChange={(e) => setF({ ...f, ordem: e.target.value })}><option value="nome">Nome (A a Z)</option><option value="acesso">Acesso mais recente</option></select></label>
        <button type="button" className="link limpar" onClick={() => { setF(limpo); if (pessoais) setParams({}) }}>Limpar filtros</button>
      </div>
      {msg && <p className="aviso">{msg}</p>}
      <p className="dica">{vistas.length} de {base.length} contas</p>
      {vista === 'rede' ? <>
        <PorEscola contas={vistas} vinc={f.rede ? { ...vinc, redes: vinc.redes.filter((r) => r.id === f.rede) } : vinc} filtrando={!!q || !!f.escola || f.funcao !== 'todas' || f.situacao !== 'todas' || f.acesso !== 'todos'} comando={comando} email={email} />
        <Turnstile onToken={setToken} reinicio={giro} />
      </> : <>
      <table className="em-cartoes">
        <thead><tr><th>Nome</th><th>E-mail</th><th>Função</th><th>Escola</th><th>Plano</th><th>Situação</th><th>Último acesso</th></tr></thead>
        <tbody>{vistas.map((c) => (
          <tr key={c.id} className="clicavel" onClick={() => irPara('/usuarios/' + c.id)}>
            <td><Link to={'/usuarios/' + c.id}>{c.nome || c.email}</Link></td><td>{c.email}</td><td>{PAPEIS[c.papel]}</td>
            <td>{pessoais || c.pessoal ? 'Conta Pessoal' : c.escola || '—'}</td><td>{PLANOS[c.plano]}</td><td>{selos(c)}</td><td>{dia(c.ultimo_acesso)}</td>
          </tr>
        ))}</tbody>
      </table>
      </>}
    </section>
  )
}

// Contas da rede separadas por rede e, dentro dela, por escola
function PorEscola({ contas, vinc, filtrando, comando, email }) {
  if (!vinc) return <p>Carregando...</p>
  const usados = new Set()
  const das = (ids) => contas.filter((c) => ids.has(c.id)).map((c) => { usados.add(c.id); return c })
  const redes = vinc.redes.map((r) => {
    const escolas = vinc.escolas.filter((e) => e.rede_id === r.id).map((e) => ({ e, contas: das(new Set([...vinc.perfis.filter((p) => p.escola_id === e.id), ...vinc.lotacoes.filter((l) => l.escola_id === e.id).map((l) => ({ id: l.perfil_id }))].map((p) => p.id))) }))
      .filter((x) => x.contas.length || (!filtrando && x.e.modo === 'institucional'))
    return { r, escolas, equipe: das(new Set(vinc.equipe.filter((m) => m.rede_id === r.id).map((m) => m.perfil_id))) }
  })
  const fora = contas.filter((c) => !usados.has(c.id))
  const tabela = (lista) => !lista.length ? <p className="dica">Nenhuma conta nesta escola.</p> : (
    <table className="em-cartoes ret-contas">
      <thead><tr><th>Nome</th><th>E-mail</th><th>Função</th><th>Situação</th><th>Último acesso</th><th>Comandos</th></tr></thead>
      <tbody>{lista.map((c) => <tr key={c.id}>
        <td><Link to={'/usuarios/' + c.id}>{c.nome || c.email}</Link></td><td>{c.email}</td><td>{PAPEIS[c.papel]}</td><td>{selos(c)}</td><td>{dia(c.ultimo_acesso)}</td>
        <td><div className="linha">
          <Link className="botao link" to={'/usuarios/' + c.id}>Editar</Link>
          <button type="button" className="link" onClick={() => email(c, 'senha')}>Nova senha</button>
          {!c.confirmado && <button type="button" className="link" onClick={() => email(c, 'confirmacao')}>Reenviar e-mail</button>}
          {c.papel !== 'admin' && <>
            <button type="button" className="link" onClick={() => comando(() => bloquear(c), c.bloqueado ? 'Conta desbloqueada.' : 'Conta bloqueada. Se estiver usando agora, sai em até 1 hora.')}>{c.bloqueado ? 'Desbloquear' : 'Bloquear'}</button>
            <button type="button" className="link" onClick={() => comando(() => excluirConta(c), 'Conta excluída.')}>Excluir</button>
          </>}
        </div></td>
      </tr>)}</tbody>
    </table>
  )
  return <>
    {redes.filter((x) => x.escolas.length || x.equipe.length).map(({ r, escolas, equipe }) => <div key={r.id}>
      <h3>{r.nome}</h3>
      {equipe.length > 0 && <><h4>Equipe da rede</h4>{tabela(equipe)}</>}
      {escolas.map((x) => <div key={x.e.id}><h4>{x.e.nome} <small>({x.contas.length})</small></h4>{tabela(x.contas)}</div>)}
    </div>)}
    {fora.length > 0 && <><h3>Sem escola</h3>{tabela(fora)}</>}
  </>
}

function Convidar({ recarregar }) {
  const [f, setF] = useState({ nome: '', email: '' })
  const [msg, setMsg] = useState('')
  const [indo, setIndo] = useState(false)
  async function enviar(e) {
    e.preventDefault()
    if (!window.confirm(`Enviar o convite para ${f.email}?`)) return
    setIndo(true); setMsg('')
    const erro = await convidar(f.email, f.nome)
    setIndo(false)
    if (erro) return setMsg('Erro: ' + erro)
    setMsg('Convite enviado. Abra a conta na lista para definir a função e a escola.'); setF({ nome: '', email: '' }); recarregar()
  }
  return (
    <details className="cartao">
      <summary>+ Convidar uma pessoa por e-mail</summary>
      <form className="linha" onSubmit={enviar}>
        <label className="campo">Nome<input required value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} /></label>
        <label className="campo">E-mail<input type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
        <button disabled={indo}>{indo ? 'Enviando...' : 'Enviar convite'}</button>
      </form>
      {msg && <p className="aviso">{msg}</p>}
    </details>
  )
}

function Ficha({ c, recarregar }) {
  const irPara = useNavigate()
  const [d, setD] = useState(null)
  const [u, setU] = useState(null)
  const [escolas, setEscolas] = useState([])
  const [plano, setPlano] = useState({ plano: c.plano, ate: '' })
  const [token, setToken] = useState('')
  const [giro, setGiro] = useState(0)
  const [msg, setMsg] = useState('')
  async function carregar() {
    const [x, p, e] = await Promise.all([supabase.rpc('conta_ficha', { p_alvo: c.id }), supabase.from('perfis').select('*').eq('id', c.id).single(), supabase.from('escolas').select('id,nome').order('nome')])
    if (x.error || p.error) return setMsg('Erro: ' + (x.error || p.error).message)
    setD(x.data); setU(p.data); setEscolas(e.data || []); setPlano({ plano: c.plano, ate: x.data.ate || '' })
  }
  useEffect(() => { carregar() }, [])
  async function fazer(pergunta, acao, ok) {
    if (pergunta && !window.confirm(pergunta)) return
    const { error } = await acao()
    setMsg(error ? 'Erro: ' + error.message : ok)
    if (!error) { await recarregar(); await carregar() }
  }
  const nomeEscola = (id) => escolas.find((e) => e.id === id)?.nome || 'sem escola'
  const definir = (papel, escola) => fazer(`Alterar o cadastro de ${u.nome}?\n${papel !== u.papel ? 'Função: ' + PAPEIS[papel] : 'Escola: ' + nomeEscola(escola)}`,
    () => supabase.rpc('definir_perfil', { usuario: u.id, novo_papel: papel, escola: escola || null }), 'Cadastro atualizado.')
  function turno(t) {
    const tem = (u.turnos || []).includes(t)
    fazer(`${tem ? 'Retirar' : 'Incluir'} o turno ${t} ${tem ? 'de' : 'para'} ${u.nome}?`, () => supabase.rpc('definir_turnos', { usuario: u.id, lista: tem ? u.turnos.filter((x) => x !== t) : [...(u.turnos || []), t] }), 'Turnos salvos.')
  }
  async function enviar(tipo) {
    const r = await enviarEmail(c, tipo, token)
    if (!r) return
    setMsg(r.error ? 'Erro: ' + r.error.message : 'E-mail enviado.')
    if (!r.error) await carregar()
    setToken(''); setGiro((g) => g + 1)
  }
  function exportar() {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ gerado_em: new Date().toISOString(), nome: c.nome, email: c.email, funcao: u.papel, plano: c.plano, ...d }, null, 2)], { type: 'application/json' }))
    a.download = 'conta-ducai.json'; a.click(); URL.revokeObjectURL(a.href)
  }
  const voltar = c.usaPessoal ? '/assinaturas' : '/contas-rede'
  async function excluir() {
    const r = await excluirConta(c)
    if (!r) return
    if (r.error) return setMsg('Erro: ' + r.error.message)
    await recarregar(); irPara(voltar)
  }
  if (!d || !u) return <p>{msg || 'Carregando...'}</p>
  const admin = u.papel === 'admin'
  const vinculos = [...d.lotacoes, ...d.redes]
  return (
    <section className="usuarios">
      <p><Link to={voltar}>← Voltar para as contas</Link></p>
      <div className="topo-pagina"><h2>{c.nome || c.email}</h2><div>{selos(c)}</div></div>
      {msg && <p className="aviso">{msg}</p>}
      <div className="duas-colunas">
        <div className="cartao">
          <h3>Dados da conta</h3>
          <form className="linha" onSubmit={(e) => { e.preventDefault(); const nome = e.target.nome.value.trim(); fazer(`Mudar o nome desta conta para ${nome}?`, () => supabase.rpc('definir_nome', { p_alvo: c.id, p_nome: nome }), 'Nome salvo.') }}>
            <label className="campo">Nome<input name="nome" required minLength={3} maxLength={120} defaultValue={u.nome} /></label>
            <button>Salvar nome</button>
          </form>
          <p><b>E-mail:</b> {c.email}<br /><b>Tipo:</b> {c.pessoal ? 'Conta Pessoal' : c.usaPessoal ? 'Rede e Conta Pessoal' : 'Rede'}<br /><b>CPF:</b> {u.cpf_mascara || 'não informado'}<br /><b>Criada em:</b> {dia(d.criado_em)}<br /><b>Último acesso:</b> {dia(c.ultimo_acesso)}<br />
            <b>Turmas próprias:</b> {d.turmas_proprias}<br /><b>Mensagens no Fale conosco:</b> {d.mensagens}{vinculos.length > 0 && <><br /><b>Vínculos:</b> {vinculos.join('; ')}</>}</p>
        </div>
        <div className="cartao">
          <h3>Função e escola</h3>
          {admin ? <p>Conta de administrador: não é alterada por aqui.</p> : <>
            {u.papel === 'pendente' && u.funcao_solicitada && <p>Pediu: <b>{PAPEIS[u.funcao_solicitada]}</b>{u.escola_solicitada ? ` em ${nomeEscola(u.escola_solicitada)}` : ''}. {' '}
              <button disabled={!c.confirmado || !u.cpf_mascara} title={!c.confirmado || !u.cpf_mascara ? 'Falta confirmar o e-mail ou informar o CPF' : ''} onClick={() => definir(u.funcao_solicitada, u.escola_solicitada)}>Autorizar</button></p>}
            <div className="linha">
              <label className="campo">Função<select value={u.papel} onChange={(e) => definir(e.target.value, u.escola_id)}>{Object.entries(PAPEIS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
              <label className="campo">Escola<select value={u.escola_id || ''} onChange={(e) => definir(u.papel, e.target.value)}><option value="">Sem escola</option>{escolas.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></label>
            </div>
            <div className="linha">{TURNOS.map((t) => <label key={t} className="caixa"><input type="checkbox" checked={(u.turnos || []).includes(t)} onChange={() => turno(t)} /> {t}</label>)}</div>
          </>}
        </div>
        <div className="cartao">
          <h3>Plano</h3>
          <form className="linha" onSubmit={(e) => { e.preventDefault(); fazer(`Definir o plano ${PLANOS[plano.plano]} para ${c.nome || c.email}?`, () => supabase.rpc('definir_plano', { p_email: c.email, p_plano: plano.plano, p_ate: plano.ate || null }), 'Plano salvo.') }}>
            <label className="campo">Plano<select value={plano.plano} onChange={(e) => setPlano({ ...plano, plano: e.target.value })}>{Object.entries(PLANOS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
            <label className="campo">Válido até (opcional)<input type="date" value={plano.ate} onChange={(e) => setPlano({ ...plano, ate: e.target.value })} /></label>
            <button>Salvar plano</button>
          </form>
          {d.pagamentos.length ? <table><thead><tr><th>Pago em</th><th>Plano</th><th>Valor</th><th>Até</th></tr></thead><tbody>{d.pagamentos.map((p, i) => <tr key={i}><td>{dia(p.em)}</td><td>{PLANOS[p.plano]}</td><td>{Number(p.valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td><td>{dia(p.ate)}</td></tr>)}</tbody></table> : <p className="dica">Nenhum pagamento registrado.</p>}
        </div>
        <div className="cartao">
          <h3>Acesso</h3>
          <div className="linha">
            <button onClick={() => enviar('senha')}>Enviar nova senha</button>
            {!c.confirmado && <button onClick={() => enviar('confirmacao')}>Reenviar e-mail de confirmação</button>}
            {!admin && <button className={c.bloqueado ? '' : 'link'} onClick={async () => { const r = await bloquear(c); if (r) fazer(null, async () => r, r.aviso || (c.bloqueado ? 'Conta desbloqueada.' : 'Conta bloqueada. Se estiver usando agora, sai em até 1 hora.')) }}>{c.bloqueado ? 'Desbloquear conta' : 'Bloquear conta'}</button>}
          </div>
          <Turnstile onToken={setToken} reinicio={giro} />
        </div>
      </div>
      <div className="cartao">
        <h3>Vínculos na escola e dados da conta (LGPD)</h3>
        <div className="linha">
          {!admin && u.escola_id && <button onClick={async () => setMsg(await administrarEscola(u.escola_id, u.papel === 'professor' ? '/professores' : '/pedagogos'))}>Vincular turmas e disciplinas na escola →</button>}
          <button onClick={exportar}>Baixar os dados da conta</button>
          {!admin && <button className="link" onClick={excluir}>Excluir conta</button>}
        </div>
        <p className="dica">O arquivo traz só os dados da conta, sem dados de alunos. Os materiais pessoais a própria pessoa baixa em Meu perfil. Conta que tem ou já teve vínculo com escola ou rede não é excluída, para os registros nunca sumirem: use Bloquear.</p>
      </div>
      <div className="cartao">
        <h3>Registro de ações da administração</h3>
        {d.acoes.length ? <ul>{d.acoes.map((a, i) => <li key={i}>{new Date(a.em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })} · {a.acao}</li>)}</ul> : <p className="dica">Nenhuma ação registrada.</p>}
      </div>
    </section>
  )
}
