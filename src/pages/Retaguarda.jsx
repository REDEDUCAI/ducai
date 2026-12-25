import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { ConfigurarSegundaEtapa } from '../components/SegundaEtapa'
import { seteDias, listaDeContas } from './Contas'
import { fatorAtivo } from '../lib/segundaEtapa'

const mb = (v) => (v / 1048576).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' MB'
const pct = (v, total) => Math.round((v / total) * 100)
const data = (d) => d.toLocaleDateString('sv-SE') // AAAA-MM-DD no fuso do navegador
const reais = (v) => (v == null ? null : Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }))
const quando = (v) => new Date(v).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

// Retaguarda em setores: o Painel resume cada setor e cada um tem a sua página. Só contas e números, nunca dados de alunos.
function useNumeros() {
  const [d, setD] = useState(null)
  useEffect(() => {
    const contar = (t) => supabase.from(t).select('*', { count: 'exact', head: true })
    Promise.all([
      listaDeContas(),
      contar('perfis').gte('criado_em', seteDias()),
      supabase.rpc('contestacoes_detalhe'),
      contar('contatos').eq('lida', false),
      supabase.rpc('assinaturas_painel'),
      supabase.rpc('uso_banco'),
      supabase.from('backup_registro').select('em').order('em', { ascending: false }).limit(1),
      contar('questoes').eq('situacao', 'rascunho'),
      contar('avisos_gerais').gte('ate', data(new Date())),
      contar('semed_membros'),
    ]).then((r) => {
      const [l, n, c, m, a, u, b, q, av, eq] = r
      const contas = l.data, plano = a.data
      const hoje = data(new Date()), limite = data(new Date(Date.now() + 30 * 864e5))
      const q2 = (teste) => contas?.filter(teste).length
      const soma = (k) => plano?.redes.reduce((t, x) => t + x[k], 0)
      setD({
        erro: r.some((x) => x.error),
        contas: contas?.length, novas: n.count, pendentes: q2((x) => x.papel === 'pendente'), bloqueadas: q2((x) => x.bloqueado),
        deRede: q2((x) => !x.pessoal || x.papel === 'admin' || x.papel === 'pendente'),
        pessoais: q2((x) => x.usaPessoal && x.papel !== 'admin'), pagantes: q2((x) => x.usaPessoal && x.papel !== 'admin' && x.plano !== 'gratis'),
        contestacoes: c.data?.filter((x) => x.status === 'aberta').length, mensagens: m.count,
        recebido: plano?.recebido_mes, ativas: plano?.contas.filter((x) => !x.ate || x.ate >= hoje).length,
        vencendo: plano?.contas.filter((x) => x.ate && x.ate >= hoje && x.ate <= limite).length,
        redes: plano?.redes, escolas: soma('escolas'), vinculadas: soma('contas'),
        uso: u.data, backup: b.data?.[0]?.em, questoes: q.count, avisos: av.count, equipe: eq.count,
      })
    })
  }, [])
  return d
}

const n1 = (n, um, varios) => `${n ?? '—'} ${n === 1 ? um : varios}`
const Cartao = ({ n, texto, para, alerta }) => <Link className={'pe-card ' + (alerta && n ? 'alerta' : 'ok')} to={para}><b>{n ?? '—'}</b><span>{texto}</span></Link>
const Atalho = ({ para, titulo, texto }) => <Link className="pe-card ret-atalho" to={para}><strong>{titulo}</strong><span>{texto}</span></Link>
const Setor = ({ titulo, para, children }) => <>
  <h3><Link to={para}>{titulo} →</Link></h3>
  <div className="retaguarda-cartoes">{children}</div>
</>
const cheio = (u) => (u ? Math.max(pct(u.bytes, u.limite), pct(u.arquivos, u.limite_arquivos)) : null)
const Pagina = ({ titulo, d, children }) => !d ? <p>Carregando...</p> : (
  <section className="ret-painel">
    <div className="topo-pagina"><h2>{titulo}</h2></div>
    {d.erro && <p className="aviso">Alguns números não carregaram. Atualize a página.</p>}
    {children}
  </section>
)

export default function Retaguarda() {
  const d = useNumeros()
  const { sessao } = useSessao()
  return (
    <Pagina titulo="Retaguarda da DUCAI" d={d}>{d && <>
      <Setor titulo="Financeiro" para="/planos">
        <Cartao n={reais(d.recebido)} texto="recebido neste mês" para="/planos" />
        <Cartao n={d.ativas} texto="assinaturas ativas" para="/planos?filtro=ativas" />
        <Cartao n={d.vencendo} texto="planos vencendo em 30 dias" para="/planos?filtro=vencendo" alerta />
      </Setor>
      <Setor titulo="Administrativo" para="/administrativo">
        <Cartao n={d.mensagens} texto="mensagens novas do Fale conosco" para="/mensagens" alerta />
        <Cartao n={d.contestacoes} texto="contestações de CPF" para="/usuarios" alerta />
        <Cartao n={d.questoes} texto="questões para revisar" para="/revisar-questoes" alerta />
      </Setor>
      <Setor titulo="Redes" para="/redes">
        <Cartao n={d.redes?.length} texto="redes cadastradas" para="/redes" />
        <Cartao n={d.escolas} texto="escolas ativas" para="/escolas" />
        <Cartao n={d.vinculadas} texto="contas vinculadas às redes" para="/redes" />
      </Setor>
      <Setor titulo="Contas" para="/usuarios">
        <Cartao n={d.contas} texto="contas cadastradas" para="/usuarios" />
        <Cartao n={d.novas} texto="novas nos últimos 7 dias" para="/usuarios?situacao=novas" />
        <Cartao n={d.pendentes} texto="aguardando autorização" para="/usuarios?situacao=pendente" alerta />
        <Cartao n={d.deRede} texto="Rede: contas" para="/contas-rede" />
        <Cartao n={d.pessoais} texto="Assinaturas: Contas Pessoais" para="/assinaturas" />
        <Cartao n={d.pagantes} texto="Assinaturas: em plano pago" para="/assinaturas" />
      </Setor>
      <Setor titulo="Sistema" para="/sistema">
        <Cartao n={cheio(d.uso) == null ? null : cheio(d.uso) + '%'} texto="do plano gratuito do banco em uso" para="/sistema" alerta={cheio(d.uso) >= 70} />
        <Cartao n={d.backup ? quando(d.backup) : null} texto="último backup conferido" para="/sistema" alerta={d.backup && Date.now() - new Date(d.backup) > 2 * 864e5} />
        <Cartao n={fatorAtivo(sessao.user) ? 'Ativada' : 'Desligada'} texto="segunda etapa do login" para="/sistema" alerta={!fatorAtivo(sessao.user)} />
      </Setor>
    </>}</Pagina>
  )
}

export function SetorAdministrativo() {
  const d = useNumeros()
  return (
    <Pagina titulo="Administrativo" d={d}>{d && <div className="retaguarda-cartoes">
      <Atalho para="/mensagens" titulo="Fale conosco" texto={n1(d.mensagens, 'mensagem nova', 'mensagens novas')} />
      <Atalho para="/usuarios" titulo="Contestações de CPF" texto={`${d.contestacoes ?? '—'} em aberto`} />
      <Atalho para="/avisos-gerais" titulo="Aviso geral" texto={`${d.avisos ?? '—'} no ar`} />
      <Atalho para="/revisar-questoes" titulo="Questões para revisar" texto={`${d.questoes ?? '—'} em rascunho`} />
      <Atalho para="/registro-acoes" titulo="Registro de ações" texto="O que a administração fez" />
      <Atalho para="/editar-termos" titulo="Termos de Uso" texto="Ver ou editar o texto" />
    </div>}</Pagina>
  )
}

export function SetorRedes() {
  const d = useNumeros()
  return (
    <Pagina titulo="Redes" d={d}>{d && <>
      <div className="retaguarda-cartoes">
        <Atalho para="/rede" titulo="Cadastro de redes" texto={n1(d.redes?.length, 'rede', 'redes')} />
        <Atalho para="/escolas" titulo="Escolas" texto={n1(d.escolas, 'ativa', 'ativas')} />
        <Atalho para="/semed" titulo="Equipe da rede" texto={n1(d.equipe, 'pessoa', 'pessoas')} />
        <Atalho para="/ativacao" titulo="Ativar rede e escolas" texto="Ligar ou desligar" />
        <Atalho para="/ano-letivo" titulo="Ano letivo" texto="Abrir e encerrar" />
        <Atalho para="/regras-rede" titulo="Regras da rede" texto="Trimestres e pontos" />
      </div>
      <table className="em-cartoes"><thead><tr><th>Rede</th><th>Escolas ativas</th><th>Contas vinculadas</th></tr></thead>
        <tbody>{d.redes?.map((r) => <tr key={r.nome}><td>{r.nome}</td><td>{r.escolas}</td><td>{r.contas}</td></tr>)}</tbody></table>
    </>}</Pagina>
  )
}

export function SetorSistema() {
  const d = useNumeros()
  const { sessao } = useSessao()
  const u = d?.uso
  return (
    <Pagina titulo="Sistema" d={d}>{d && <>
      <p className="dica">{d.backup ? `Último backup conferido: ${quando(d.backup)}.` : 'Backup diário: ainda sem registro no Painel.'}{d.backup && Date.now() - new Date(d.backup) > 2 * 864e5 && <span className="selo alerta">atrasado</span>}</p>
      <p><Link to="/comunidade">Rede DUCAI e moderação da comunidade</Link></p>
      {u && <div className="cartao">
        <h3>Uso do banco</h3>
        <table className="em-cartoes"><thead><tr><th>Item</th><th>Em uso</th><th>Limite gratuito</th><th>Ocupado</th></tr></thead>
          <tbody>
            <tr><td>Banco de dados</td><td>{mb(u.bytes)}</td><td>{mb(u.limite)}</td><td>{pct(u.bytes, u.limite)}%</td></tr>
            <tr><td>Arquivos</td><td>{mb(u.arquivos)}</td><td>{mb(u.limite_arquivos)}</td><td>{pct(u.arquivos, u.limite_arquivos)}%</td></tr>
          </tbody></table>
      </div>}
      <ConfigurarSegundaEtapa usuario={sessao.user} />
    </>}</Pagina>
  )
}
