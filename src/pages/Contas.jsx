import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { TURNOS } from '../lib/turnos'
import { administrarEscola } from '../lib/modo'
import { convidar } from '../lib/convite'
import Turnstile, { temCaptcha } from '../components/Turnstile'
import { ConfigPlanos } from './Planos'

// Retaguarda › Contas: lista única (Conta Pessoal e rede) e ficha da conta. Só dados da conta, nunca dados de alunos.
const PAPEIS = { pendente: 'Aguardando autorização', professor: 'Professor', pedagogo: 'Pedagogo', admin: 'Administrador' }
const PLANOS = { gratis: 'Grátis', pago: 'Básico', premium: 'Premium' }
const FILTROS = { todas: 'Todas as situações', novas: 'Novas (7 dias)', pendente: 'Aguardando autorização', confirmar: 'E-mail não confirmado', bloqueada: 'Bloqueadas' }
const dia = (v) => (v ? new Date(v.length === 10 ? v + 'T12:00' : v).toLocaleDateString('pt-BR') : '—')
export const seteDias = () => new Date(Date.now() - 7 * 864e5).toISOString()
const selos = (c) => <>
  {c.bloqueado && <span className="selo alerta">bloqueada</span>}
  {!c.confirmado && <span className="selo alerta">e-mail não confirmado</span>}
  {c.papel === 'pendente' && <span className="selo alerta">aguardando</span>}
  {!c.bloqueado && c.confirmado && c.papel !== 'pendente' && <span className="selo ok">ativa</span>}
</>

// vista: 'rede' (contas das redes, por função), 'assinaturas' (Contas Pessoais, por plano) ou nada (todas)
export default function Contas({ vista }) {
  const pessoais = vista === 'assinaturas'
  const { id } = useParams()
  const irPara = useNavigate()
  const [lista, setLista] = useState(null)
  const [contest, setContest] = useState([])
  const [params] = useSearchParams()
  const [f, setF] = useState({ busca: '', tipo: 'todas', funcao: 'todas', plano: 'todos', situacao: FILTROS[params.get('situacao')] ? params.get('situacao') : 'todas' })
  const [novas, setNovas] = useState(new Set())
  const [msg, setMsg] = useState('')

  async function carregar() {
    const [l, c, n] = await Promise.all([supabase.rpc('contas_lista'), supabase.rpc('contestacoes_detalhe'), supabase.from('perfis').select('id').gte('criado_em', seteDias())])
    setNovas(new Set((n.data || []).map((x) => x.id)))
    if (l.error) setMsg('Erro: ' + l.error.message)
    setLista(l.data || []); setContest((c.data || []).filter((x) => x.status === 'aberta'))
  }
  useEffect(() => { carregar() }, [])
  async function resolver(c, liberar) {
    const { error } = await supabase.rpc('resolver_contestacao', { p_id: c.id, p_liberar: liberar })
    setMsg(error ? 'Erro: ' + error.message : liberar ? `CPF liberado. Responda a ${c.email} orientando a fazer o cadastro.` : 'Contestação recusada.'); carregar()
  }
  if (!lista) return <p>Carregando...</p>
  if (id) {
    const c = lista.find((x) => x.id === id)
    return c ? <Ficha key={id} c={c} recarregar={carregar} /> : <p>Conta não encontrada. <Link to="/usuarios">Voltar</Link></p>
  }
  const q = f.busca.trim().toLowerCase()
  // Divisões: por plano em Contas pessoais, por função em Usuários. O cartão filtra a lista.
  const base = pessoais ? lista.filter((c) => c.pessoal && c.papel !== 'admin') : vista === 'rede' ? lista.filter((c) => !c.pessoal || c.papel === 'admin' || c.papel === 'pendente') : lista
  const campo = pessoais ? 'plano' : 'funcao'
  const divisoes = pessoais
    ? [['todos', 'Contas Pessoais'], ...Object.entries(PLANOS).map(([k, n]) => [k, 'plano ' + n])]
    : [['todas', 'todas as contas'], ['admin', 'administradores'], ['pedagogo', 'pedagogos'], ['professor', 'professores'], ['pendente', 'aguardando autorização']]
  const contar = (k) => base.filter((c) => k === 'todos' || k === 'todas' || (pessoais ? c.plano : c.papel) === k).length
  const vistas = base.filter((c) => (f.plano === 'todos' || c.plano === f.plano) && (f.funcao === 'todas' || c.papel === f.funcao) && (!q || `${c.nome} ${c.email} ${c.escola || ''}`.toLowerCase().includes(q))
    && (f.tipo === 'todas' || (f.tipo === 'pessoal') === c.pessoal)
    && (f.situacao === 'todas' || (f.situacao === 'novas' && novas.has(c.id)) || (f.situacao === 'pendente' && c.papel === 'pendente') || (f.situacao === 'confirmar' && !c.confirmado) || (f.situacao === 'bloqueada' && c.bloqueado)))
  return (
    <section className="usuarios">
      <div className="topo-pagina"><h2>{pessoais ? 'Contas · Assinaturas' : vista === 'rede' ? 'Contas · Rede' : 'Todas as contas'}</h2></div>
      {pessoais && <details className="cartao"><summary>Configuração dos planos (limites, preços e recursos)</summary><ConfigPlanos aoMudar={carregar} /></details>}
      {pessoais && <h3>Usuários por plano</h3>}
      <div className="retaguarda-cartoes ret-divisoes">
        {divisoes.map(([k, texto]) => <button key={k} type="button" className={'pe-card ok' + (f[campo] === k ? ' marcado' : '')} onClick={() => setF({ ...f, [campo]: k })}><b>{contar(k)}</b><span>{texto}</span></button>)}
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
      <div className="linha filtros-contas">
        <label className="campo">Buscar<input type="search" placeholder="Nome, e-mail ou escola" value={f.busca} onChange={(e) => setF({ ...f, busca: e.target.value })} /></label>
        {!vista && <label className="campo">Tipo<select value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value })}><option value="todas">Pessoal e rede</option><option value="pessoal">Conta Pessoal</option><option value="rede">Rede</option></select></label>}
        <label className="campo">Situação<select value={f.situacao} onChange={(e) => setF({ ...f, situacao: e.target.value })}>{Object.entries(FILTROS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
      </div>
      {msg && <p className="aviso">{msg}</p>}
      <p className="dica">{vistas.length} de {base.length} contas</p>
      <table className="em-cartoes">
        <thead><tr><th>Nome</th><th>E-mail</th><th>Função</th><th>Escola</th><th>Plano</th><th>Situação</th><th>Último acesso</th></tr></thead>
        <tbody>{vistas.map((c) => (
          <tr key={c.id} className="clicavel" onClick={() => irPara('/usuarios/' + c.id)}>
            <td><Link to={'/usuarios/' + c.id}>{c.nome || c.email}</Link></td><td>{c.email}</td><td>{PAPEIS[c.papel]}</td>
            <td>{c.pessoal ? 'Conta Pessoal' : c.escola || '—'}</td><td>{PLANOS[c.plano]}</td><td>{selos(c)}</td><td>{dia(c.ultimo_acesso)}</td>
          </tr>
        ))}</tbody>
      </table>
    </section>
  )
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
    if (temCaptcha && !token) return setMsg('Aguarde a verificação "não sou robô" abaixo e tente de novo.')
    const destino = location.origin + (tipo === 'senha' ? '/nova-senha' : '/entrar')
    await fazer(`Enviar para ${c.email} o e-mail ${tipo === 'senha' ? 'de redefinição de senha' : 'de confirmação'}?`, async () => {
      const r = tipo === 'senha'
        ? await supabase.auth.resetPasswordForEmail(c.email, { redirectTo: destino, captchaToken: token || undefined })
        : await supabase.auth.resend({ type: 'signup', email: c.email, options: { emailRedirectTo: destino, captchaToken: token || undefined } })
      return r.error ? r : supabase.rpc('registrar_envio', { p_alvo: c.id, p_tipo: tipo })
    }, 'E-mail enviado.')
    setToken(''); setGiro((g) => g + 1)
  }
  function exportar() {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ gerado_em: new Date().toISOString(), nome: c.nome, email: c.email, funcao: u.papel, plano: c.plano, ...d }, null, 2)], { type: 'application/json' }))
    a.download = 'conta-ducai.json'; a.click(); URL.revokeObjectURL(a.href)
  }
  async function excluir() {
    const email = window.prompt(`Excluir a conta de ${c.nome || c.email} e os materiais pessoais dela? Não dá para desfazer.\nPara confirmar, digite o e-mail da conta:`)
    if (!email) return
    const { error } = await supabase.rpc('excluir_conta', { p_alvo: c.id, p_email: email })
    if (error) return setMsg('Erro: ' + error.message)
    await recarregar(); irPara('/usuarios')
  }
  if (!d || !u) return <p>{msg || 'Carregando...'}</p>
  const admin = u.papel === 'admin'
  const vinculos = [...d.lotacoes, ...d.redes]
  return (
    <section className="usuarios">
      <p><Link to="/usuarios">← Voltar para as contas</Link></p>
      <div className="topo-pagina"><h2>{c.nome || c.email}</h2><div>{selos(c)}</div></div>
      {msg && <p className="aviso">{msg}</p>}
      <div className="duas-colunas">
        <div className="cartao">
          <h3>Dados da conta</h3>
          <p><b>E-mail:</b> {c.email}<br /><b>Tipo:</b> {c.pessoal ? 'Conta Pessoal' : 'Rede'}<br /><b>CPF:</b> {u.cpf_mascara || 'não informado'}<br /><b>Criada em:</b> {dia(d.criado_em)}<br /><b>Último acesso:</b> {dia(c.ultimo_acesso)}<br />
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
            {!c.confirmado && <button onClick={() => enviar('confirmacao')}>Reenviar confirmação</button>}
            {!admin && <button className={c.bloqueado ? '' : 'link'} onClick={() => fazer(c.bloqueado ? `Desbloquear ${c.email}?` : `Bloquear ${c.email}? A pessoa não consegue mais entrar. Nada é apagado.`,
              () => supabase.rpc('bloquear_conta', { p_alvo: c.id, p_bloquear: !c.bloqueado }), c.bloqueado ? 'Conta desbloqueada.' : 'Conta bloqueada. Se estiver usando agora, sai em até 1 hora.')}>{c.bloqueado ? 'Desbloquear conta' : 'Bloquear conta'}</button>}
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
        <p className="dica">O arquivo traz só os dados da conta, sem dados de alunos. Os materiais pessoais a própria pessoa baixa em Meu perfil. Conta com vínculo de escola ou rede não é excluída: use Bloquear.</p>
      </div>
      <div className="cartao">
        <h3>Registro de ações da administração</h3>
        {d.acoes.length ? <ul>{d.acoes.map((a, i) => <li key={i}>{new Date(a.em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })} · {a.acao}</li>)}</ul> : <p className="dica">Nenhuma ação registrada.</p>}
      </div>
    </section>
  )
}
