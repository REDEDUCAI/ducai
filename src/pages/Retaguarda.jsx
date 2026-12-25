import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { ConfigurarSegundaEtapa } from '../components/SegundaEtapa'
import { seteDias } from './Contas'

const mb = (v) => (v / 1048576).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' MB'
const pct = (v, total) => Math.round((v / total) * 100)
const data = (d) => d.toLocaleDateString('sv-SE') // AAAA-MM-DD no fuso do navegador

// Painel da retaguarda: o que pede atenção na plataforma. Só contas e números, nunca dados de alunos.
export default function Retaguarda() {
  const { sessao } = useSessao()
  const [d, setD] = useState(null)
  const [verUso, setVerUso] = useState(false)
  useEffect(() => {
    const contar = (t) => supabase.from(t).select('*', { count: 'exact', head: true })
    Promise.all([
      contar('perfis').gte('criado_em', seteDias()),
      contar('perfis').eq('papel', 'pendente'),
      supabase.rpc('contestacoes_detalhe'),
      contar('contatos').eq('lida', false),
      contar('assinaturas').neq('plano', 'gratis').gte('ate', data(new Date())).lte('ate', data(new Date(Date.now() + 30 * 864e5))),
      contar('perfis'),
      supabase.rpc('uso_banco'),
      supabase.from('backup_registro').select('em').order('em', { ascending: false }).limit(1),
    ]).then((r) => {
      const [n, p, c, m, v, t, u, b] = r
      setD({ erro: r.some((x) => x.error), novas: n.count, pendentes: p.count, contestacoes: c.data?.filter((x) => x.status === 'aberta').length, mensagens: m.count, vencendo: v.count, contas: t.count, uso: u.data, backup: b.data?.[0]?.em })
    })
  }, [])
  if (!d) return <p>Carregando...</p>
  const card = (n, texto, para, alerta) => <Link className={'pe-card ' + (alerta && n ? 'alerta' : 'ok')} to={para}><b>{n ?? '—'}</b><span>{texto}</span></Link>
  const u = d.uso, cheio = u ? Math.max(pct(u.bytes, u.limite), pct(u.arquivos, u.limite_arquivos)) : null
  return (
    <section>
      <div className="topo-pagina"><h2>Retaguarda da DUCAI</h2></div>
      {d.erro && <p className="aviso">Alguns números não carregaram. Atualize a página.</p>}
      <div className="retaguarda-cartoes">
        {card(d.novas, 'contas novas nos últimos 7 dias', '/usuarios?situacao=novas')}
        {card(d.pendentes, 'contas aguardando autorização', '/usuarios?situacao=pendente', true)}
        {card(d.contestacoes, 'contestações de CPF', '/usuarios', true)}
        {card(d.mensagens, 'mensagens novas do Fale conosco', '/mensagens', true)}
        {card(d.vencendo, 'planos vencendo em 30 dias', '/planos?filtro=vencendo', true)}
        {card(d.contas, 'contas cadastradas', '/usuarios')}
        <a href="#uso" className={'pe-card ' + (cheio >= 70 ? 'alerta' : 'ok')} onClick={(e) => { e.preventDefault(); setVerUso(!verUso) }}><b>{u ? cheio + '%' : '—'}</b><span>do plano gratuito do banco em uso</span></a>
      </div>
      <p className="dica">{d.backup ? `Último backup conferido: ${new Date(d.backup).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}.` : 'Backup diário: ainda sem registro no Painel.'}{d.backup && Date.now() - new Date(d.backup) > 2 * 864e5 && <span className="selo alerta">atrasado</span>}</p>
      {verUso && u && <div className="cartao">
        <h3>Uso do banco</h3>
        <table className="em-cartoes"><thead><tr><th>Item</th><th>Em uso</th><th>Limite gratuito</th><th>Ocupado</th></tr></thead>
          <tbody>
            <tr><td>Banco de dados</td><td>{mb(u.bytes)}</td><td>{mb(u.limite)}</td><td>{pct(u.bytes, u.limite)}%</td></tr>
            <tr><td>Arquivos</td><td>{mb(u.arquivos)}</td><td>{mb(u.limite_arquivos)}</td><td>{pct(u.arquivos, u.limite_arquivos)}%</td></tr>
          </tbody></table>
      </div>}
      <ConfigurarSegundaEtapa usuario={sessao.user} />
    </section>
  )
}
