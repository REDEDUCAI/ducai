import { usePrecos, reais } from '../lib/precos'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { PainelPulso } from '../components/Pulso'
import { supabase } from '../lib/supabase'
import { ProgramasAdmin } from '../components/Programa'
import PainelAssinaturas from '../components/PainelAssinaturas'

// Administração › Planos: liga ou desliga os limites, marca o que cada plano (e as redes) acessa e define o plano de uma conta. Sem cobrança.
const NOMES = { gratis: 'Grátis', pago: 'Básico', premium: 'Premium' }
const PLANOS = Object.keys(NOMES)

function Precos() {
  const atuais = usePrecos()
  const [f, setF] = useState(null)
  const [msg, setMsg] = useState('')
  const p = f || atuais
  async function salvar(e) {
    e.preventDefault()
    if (!window.confirm('Mudar os preços? Valem para as novas compras. Os Termos de Uso pedem aviso por e-mail com 30 dias de antecedência a quem já assina.')) return
    const { error } = await supabase.rpc('salvar_precos', { p })
    setMsg(error ? 'Erro: ' + error.message : 'Preços salvos.')
  }
  return (
    <form className="cartao" onSubmit={salvar}>
      <h3>Preços</h3>
      {[['pago', 'Básico'], ['premium', 'Premium']].map(([k, nome]) => <div key={k} className="linha">{[['mes', 'mês'], ['tri', 'trimestre'], ['ano', 'ano']].map(([per, rot]) =>
        <label key={per} className="campo">{nome}, por {rot} (R$)<input type="number" step="0.01" min="1" required value={p[k + '/' + per]} onChange={(e) => setF({ ...p, [k + '/' + per]: Number(e.target.value) })} /></label>)}</div>)}
      <button disabled={!f}>Salvar preços</button>
      {msg && <p className="aviso">{msg}</p>}
    </form>
  )
}

export function ConfigPlanos({ aoMudar }) {
  const precos = usePrecos()
  const PRECOS = { gratis: 'R$ 0', pago: reais(precos['pago/mes']) + '/mês', premium: reais(precos['premium/mes']) + '/mês' }
  const [d, setD] = useState(null)
  const [f, setF] = useState({ email: '', plano: 'pago', ate: '' })
  const [msg, setMsg] = useState('')
  async function carregar() {
    const [c, l] = await Promise.all([supabase.from('planos_config').select('*').single(), supabase.from('planos_limites').select('*')])
    setD({ ativo: !!c.data?.ativo, exclusao: !!c.data?.exclusao, limites: (l.data || []).sort((x, y) => (x.gratis === 0) - (y.gratis === 0) || (x.pago === 0) - (y.pago === 0) || x.nome.localeCompare(y.nome)) })
  }
  useEffect(() => { carregar() }, [])
  async function alternar() {
    if (!window.confirm(d.ativo ? 'Desligar os limites? Todas as contas voltam a usar tudo.' : 'Ligar os limites agora? Eles passam a valer para TODAS as Contas Pessoais, e quem não tem plano definido fica no Grátis. Nada do que já existe é apagado.')) return
    const { error } = await supabase.rpc('ligar_limites', { p_ativo: !d.ativo }); setMsg(error ? 'Erro: ' + error.message : 'Salvo.'); carregar()
  }
  async function alternarExclusao() {
    if (!window.confirm(d.exclusao ? 'Desligar os avisos e a exclusão automática?' : 'Ligar os avisos e a exclusão automática? Quem pagou e deixou de pagar recebe e-mail 30 e 7 dias antes e, 60 dias após o fim do plano, o que passar do Grátis é APAGADO, sem recuperação.')) return
    const { error } = await supabase.rpc('ligar_exclusao', { p_ligar: !d.exclusao }); setMsg(error ? 'Erro: ' + error.message : 'Salvo.'); carregar()
  }
  const mudar = (recurso, campo, v) => setD({ ...d, limites: d.limites.map((x) => (x.recurso === recurso ? { ...x, [campo]: v, mudou: true } : x)) })
  async function salvarTabela() {
    for (const x of d.limites.filter((l) => l.mudou)) {
      const { error } = await supabase.rpc('salvar_limite', { p_recurso: x.recurso, p_gratis: x.gratis, p_pago: x.pago, p_premium: x.premium, p_rede: x.rede })
      if (error) return setMsg(`Erro em ${x.nome}: ${error.message}`)
    }
    setMsg('Tabela de planos salva.'); carregar()
  }
  async function definir(email, plano, ate) {
    const { data, error } = await supabase.rpc('definir_plano', { p_email: email, p_plano: plano, p_ate: ate || null })
    setMsg(error ? 'Erro: ' + error.message : `${data}: plano ${NOMES[plano]}.`); if (!error) { setF({ ...f, email: '' }); carregar(); aoMudar?.() }
  }
  if (!d) return <p>Carregando...</p>
  return (
    <div className="ret-config">
      <div className="cartao">
        <p>Limites: <span className={'selo ' + (d.ativo ? 'ok' : '')}>{d.ativo ? 'Ligados' : 'Desligados'}</span> {d.ativo ? 'Cada conta segue o seu plano.' : 'Todas as contas usam tudo, sem limite.'}</p>
        <p className="dica">Combinado: ligar só depois do 1º trimestre. Não há cobrança nesta tela.</p>
        <button className={d.ativo ? 'link' : ''} onClick={alternar}>{d.ativo ? 'Desligar limites' : 'Ligar limites'}</button> <Link className="botao link" to="/editar-termos">Ver ou editar os Termos de Uso</Link>
        <p>Exclusão após 60 dias sem pagamento: <span className={'selo ' + (d.exclusao ? 'ok' : '')}>{d.exclusao ? 'Ligada' : 'Desligada'}</span></p>
        <button className="link" onClick={alternarExclusao}>{d.exclusao ? 'Desligar avisos e exclusão' : 'Ligar avisos e exclusão'}</button>
      </div>
      {msg && <p className="aviso">{msg}</p>}
      <Precos />
      <h3>Tabela de planos</h3>
      <div className="rolagem"><table><thead><tr><th>Recurso</th>{PLANOS.map((p) => <th key={p}>{NOMES[p]}<br /><small>{PRECOS[p]}</small></th>)}<th>Redes</th></tr></thead>
        <tbody>{d.limites.map((x) => <tr key={x.recurso}><td>{x.nome}</td>
          {PLANOS.map((p) => <td key={p}>{x.quantidade
            ? <input type="number" min="0" className="campo-limite" placeholder="Sem limite" aria-label={`${x.nome}, ${NOMES[p]}`} value={x[p] ?? ''} onChange={(e) => mudar(x.recurso, p, e.target.value === '' ? null : Number(e.target.value))} />
            : <input type="checkbox" aria-label={`${x.nome}, ${NOMES[p]}`} checked={x[p] !== 0} onChange={(e) => mudar(x.recurso, p, e.target.checked ? null : 0)} />}</td>)}
          <td>{x.quantidade ? 'Sem limite' : <input type="checkbox" aria-label={`${x.nome}, redes`} checked={x.rede} onChange={(e) => mudar(x.recurso, 'rede', e.target.checked)} />}</td></tr>)}</tbody></table></div>
      <p className="dica">Marcado = incluído. Nas quantidades, deixe em branco para não ter limite.</p>
      <p><button disabled={!d.limites.some((l) => l.mudou)} onClick={salvarTabela}>Salvar tabela de planos</button></p>
      <form className="cartao" onSubmit={(e) => { e.preventDefault(); definir(f.email, f.plano, f.ate) }}>
        <h3>Definir o plano de uma conta</h3>
        <div className="linha">
          <label className="campo">E-mail da conta<input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required /></label>
          <label className="campo">Plano<select value={f.plano} onChange={(e) => setF({ ...f, plano: e.target.value })}>{Object.entries(NOMES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label className="campo">Válido até (opcional)<input type="date" value={f.ate} onChange={(e) => setF({ ...f, ate: e.target.value })} /></label>
        </div>
        <button>Salvar plano</button>
      </form>
    </div>
  )
}

// Contas › Configuração dos planos
export function PaginaPlanos() {
  return (
    <section className="ret-assin">
      <div className="topo-pagina"><h2>Contas · Configuração dos planos</h2></div>
      <ConfigPlanos />
      <ProgramasAdmin />
    </section>
  )
}

export default function Financeiro() {
  return (
    <section className="ret-assin">
      <div className="topo-pagina"><h2>Financeiro</h2></div>
      <PainelAssinaturas />
      <PainelPulso />
    </section>
  )
}
