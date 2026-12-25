import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'

// Painel da retaguarda: o que pede atenção na plataforma. Só contas e números, nunca dados de alunos.
export default function Retaguarda() {
  const [d, setD] = useState(null)
  useEffect(() => {
    const contar = (t) => supabase.from(t).select('*', { count: 'exact', head: true })
    Promise.all([
      contar('perfis').eq('papel', 'pendente'),
      supabase.rpc('contestacoes_detalhe'),
      contar('contatos').eq('lida', false),
      contar('perfis'),
      contar('assinaturas').neq('plano', 'gratis'),
    ]).then(([p, c, m, t, a]) => setD({
      erro: [p, c, m, t, a].some((x) => x.error),
      pendentes: p.count, contestacoes: c.data?.filter((x) => x.status === 'aberta').length, mensagens: m.count, contas: t.count, planos: a.count,
    }))
  }, [])
  if (!d) return <p>Carregando...</p>
  const card = (n, texto, para, alerta) => <Link className={'pe-card ' + (alerta && n ? 'alerta' : 'ok')} to={para}><b>{n ?? '—'}</b><span>{texto}</span></Link>
  return (
    <section>
      <div className="topo-pagina"><h2>Retaguarda da DUCAI</h2></div>
      {d.erro && <p className="aviso">Alguns números não carregaram. Atualize a página.</p>}
      <div className="retaguarda-cartoes">
        {card(d.pendentes, 'contas aguardando autorização', '/usuarios', true)}
        {card(d.contestacoes, 'contestações de CPF', '/usuarios', true)}
        {card(d.mensagens, 'mensagens novas do Fale conosco', '/mensagens', true)}
        {card(d.contas, 'contas cadastradas', '/usuarios')}
        {card(d.planos, 'contas com plano Básico ou Premium', '/planos')}
      </div>
    </section>
  )
}
