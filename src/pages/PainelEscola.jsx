import { REGRAS } from '../lib/modelo'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { usePendencias } from '../lib/pendencias'
import { ANO_LETIVO } from '../lib/ano'
import { redeDoContexto } from '../lib/modo'

// Painel da escola (pedido do usuário, 21/12/2026): visão geral para o pedagogo e a secretaria da escola.
// O Painel da rede fica só para a equipe da rede e o admin.
const pct = (a, b) => (b ? (Math.round((a / b) * 1000) / 10).toLocaleString('pt-BR') + '%' : '—')

export default function PainelEscola() {
  const { perfil } = useSessao()
  const p = usePendencias()
  const escolaId = perfil.ativa?.id || perfil.escola_id
  const [d, setD] = useState(null)
  useEffect(() => {
    if (!escolaId) return
    Promise.all([
      supabase.from('turmas').select('id,nome,turno,supervisor:perfis!pedagogo_id(nome),orientador:perfis!orientador_id(nome),alunos!alunos_turma_id_fkey(id,ativo)').eq('escola_id', escolaId).is('dono_id', null).order('nome'),
      supabase.rpc('painel_rede', { p_rede: redeDoContexto(perfil), p_ano: ANO_LETIVO }),
      supabase.from('vinculos').select('professor_id,turmas!inner(escola_id,nome)').eq('turmas.escola_id', escolaId).is('turmas.dono_id', null),
      supabase.from('planos_trimestrais').select('status,turmas!inner(escola_id,nome)').eq('turmas.escola_id', escolaId).is('turmas.dono_id', null),
      supabase.rpc('alertas_diario'),
      supabase.rpc('indicadores_piloto', { p_escola: escolaId, p_ano: ANO_LETIVO }),
    ]).then(([t, pr, v, pl, al, ip]) => {
      const real = (n) => !/teste/i.test(n || '')
      const turmas = (t.data || []).filter((x) => real(x.nome)).map((x) => ({ ...x, n: (x.alunos || []).filter((a) => a.ativo).length }))
      const ids = new Set(turmas.map((x) => x.id))
      const alertas = {}
      for (const a of al.data || []) if (ids.has(a.turma_id)) { const o = (alertas[a.turma_id] ||= { f: 0, n: 0 }); o.f += a.freq_baixa; o.n += a.nota_baixa }
      const planos = (pl.data || []).filter((x) => real(x.turmas.nome)).reduce((s, x) => ({ ...s, [x.status]: (s[x.status] || 0) + 1 }), {})
      setD({ turmas, ind: (pr.data || []).find((x) => x.escola_id === escolaId), profs: new Set((v.data || []).filter((x) => real(x.turmas.nome)).map((x) => x.professor_id)).size, planos, alertas, piloto: ip.data })
    })
  }, [escolaId])
  if (!escolaId) return <section><h2>Painel da escola</h2><p>Escolha uma escola em Trocar vínculo.</p></section>
  if (!d) return <section><h2>Painel da escola</h2><p>Carregando...</p></section>
  const alunos = d.turmas.reduce((s, x) => s + x.n, 0), ind = d.ind
  const card = (n, t, to, cor = '') => <Link to={to} className={'pe-card ' + cor}><b>{n}</b><span>{t}</span></Link>
  return (
    <section className="painel-escola">
      <div className="topo-pagina">
        <h2>Painel da escola · {ANO_LETIVO}</h2>
        <p className="dica">{perfil.ativa?.nome || perfil.escolas?.nome}. Clique em um quadro para abrir a tela correspondente.</p>
      </div>
      <h3>A escola</h3>
      <div className="pe-grade">
        {card(d.turmas.length, 'turmas', '/turmas')}
        {card(alunos, 'alunos ativos', '/alunos')}
        {card(d.profs, d.profs === 1 ? 'professor com turma' : 'professores com turma', '/professores')}
        {/* Definir o supervisor é tarefa da secretaria: o quadro só aparece para ela e para o admin */}
        {(perfil.secretaria || perfil.papel === 'admin') && card(d.turmas.filter((x) => !x.supervisor).length, 'turmas sem pedagogo supervisor', '/turmas', d.turmas.some((x) => !x.supervisor) ? 'alerta' : 'ok')}
      </div>
      <h3>Aprendizagem e frequência</h3>
      <div className="pe-grade">
        {card(ind ? `${ind.nota_baixa} (${pct(ind.nota_baixa, ind.alunos)})` : '—', 'alunos com nota baixa (abaixo de 60% em um trimestre)', '/panorama', ind?.nota_baixa ? 'alerta' : 'ok')}
        {card(ind ? `${ind.faltosos} (${pct(ind.faltosos, ind.alunos)})` : '—', 'alunos com frequência abaixo de 75%', '/busca-ativa', ind?.faltosos ? 'alerta' : 'ok')}
        {card(ind ? `${ind.distorcao} (${pct(ind.distorcao, ind.com_nascimento)})` : '—', 'distorção idade-série (com data de nascimento)', '/alunos')}
        {card(p.buscaAtiva || 0, 'alunos na Busca Ativa', '/busca-ativa', p.buscaAtiva ? 'alerta' : 'ok')}
      </div>
      <h3>Acompanhamento pedagógico</h3>
      <div className="pe-grade">
        {card(p.paraAprovar?.length || 0, 'planos para aprovar', '/para-aprovar', p.paraAprovar?.length ? 'alerta' : 'ok')}
        {card(`${d.planos.aprovado || 0} / ${(d.planos.aprovado || 0) + (d.planos.enviado || 0) + (d.planos.devolvido || 0) + (d.planos.rascunho || 0)}`, 'planos trimestrais aprovados', '/acompanhamento')}
        {card(p.paralelas?.length || 0, `paralelas atrasadas (mais de ${REGRAS.paralela} dias)`, '/acompanhamento-avaliacoes', p.paralelas?.length ? 'alerta' : 'ok')}
        {card(p.encPendentes || 0, 'encaminhamentos aguardando atendimento', '/encaminhamentos', p.encPendentes ? 'alerta' : 'ok')}
        {card(p.ocorrencias?.length || 0, 'ocorrências aguardando ciência', '/nota10', p.ocorrencias?.length ? 'alerta' : 'ok')}
      </div>
      {d.piloto && <>
        <h3>Uso da plataforma</h3>
        <div className="pe-grade">
          {card(`${d.piloto.professores_ativos} / ${d.piloto.professores}`, 'professores que usaram a DUCAI nos últimos 14 dias', '/professores')}
          {card(`${d.piloto.chamadas_no_dia} / ${d.piloto.chamadas}`, 'chamadas registradas no próprio dia da aula', '/frequencia')}
          {card(`${d.piloto.planos_no_prazo} / ${d.piloto.planos_com_prazo}`, 'planos trimestrais enviados no prazo', '/acompanhamento')}
        </div>
        <p className="dica">As turmas de teste não entram nos números da escola.</p>
      </>}
      <h3>Turmas</h3>
      <div className="tabela-rolagem"><table className="tab-grade em-cartoes">
        <thead><tr><th>Turma</th><th>Turno</th><th>Alunos</th><th>Pedagogo supervisor</th><th>Orientador</th><th>Alertas de frequência</th><th>Alertas de nota</th><th></th></tr></thead>
        <tbody>{d.turmas.map((t) => { const a = d.alertas[t.id] || { f: 0, n: 0 }; return (
          <tr key={t.id}><td><b>{t.nome}</b></td><td>{t.turno || '—'}</td><td>{t.n}</td><td className={t.supervisor ? '' : 'baixa'}>{t.supervisor?.nome || 'sem supervisor'}</td><td>{t.orientador?.nome || '—'}</td>
            <td className={a.f ? 'baixa' : ''}>{a.f}</td><td className={a.n ? 'baixa' : ''}>{a.n}</td><td><Link className="botao" to={'/turmas/' + t.id}>Abrir</Link></td></tr>) })}</tbody>
      </table></div>
      <p className="dica">Nota baixa: ao menos um trimestre completo abaixo de 60% (Regimento, art. 137). Frequência: mínimo de 75% (LDB, art. 24, VI). Distorção idade-série: 2 anos ou mais acima da idade recomendada (critério do Inep). Alertas por turma contam alunos × disciplinas.</p>
    </section>
  )
}
