import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { modoDe, rotuloVinculo } from '../lib/modo'
import { fmtData } from '../lib/diario'
import { hora } from '../lib/planner'
import { useLiberado } from '../lib/planos'
import Pulso from '../components/Pulso'

// Minha Jornada Docente: "O que precisa da minha atenção agora?". Uma consulta só; nada é guardado aqui.
const n = (q, um, varios) => `${q} ${q === 1 ? um : varios}`
const saudacao = () => { const h = new Date().getHours(); return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite' }

export default function Jornada() {
  const { perfil } = useSessao()
  const rede = modoDe(perfil) === 'rede'
  const liberado = useLiberado('jornada') || rede
  const [d, setD] = useState(null)
  useEffect(() => { supabase.rpc('minha_jornada', { p_ano: perfil.ano, p_escola: rede ? perfil.escola_id || null : perfil.escola_ativa_id || null, p_rede: rede }).then(({ data, error }) => setD(error ? { erro: error.message } : data)) }, [])
  if (!liberado) return <section><h2>Minha Jornada Docente</h2><p className="aviso">Este recurso não faz parte do seu plano. O que você já criou continua guardado.</p></section>
  if (!d) return <p>Carregando...</p>
  if (d.erro) return <p className="aviso">Não foi possível abrir a jornada. Atualize a página.</p>
  const atencao = [
    ...d.documentos.map((x) => ({ i: '📄', t: `${x.dono} compartilhou “${x.titulo}” com você`, b: 'Abrir', r: '/documentos/' + x.id })),
    d.sem_chamada > 0 && { i: '✅', t: n(d.sem_chamada, 'aula prevista sem chamada', 'aulas previstas sem chamada') + ' nos últimos 30 dias', b: 'Fazer chamada', r: '/frequencia' },
    d.sem_conteudo > 0 && { i: '📝', t: n(d.sem_conteudo, 'aula sem conteúdo registrado', 'aulas sem conteúdo registrado') + ' nos últimos 30 dias', b: 'Registrar conteúdo', r: '/conteudos' },
    ...d.provas.map((x) => ({ i: '📊', t: `“${x.titulo}” (${x.turma}): ${n(x.faltam, 'prova para corrigir', 'provas para corrigir')}`, b: 'Corrigir', r: '/provas/turma/' + x.id })),
    ...d.intervencoes.filter((x) => x.vencida).map((x) => ({ i: '↻', t: `“${x.titulo}” (${x.turma}) passou da data de revisão: ${fmtData(x.revisao)}`, b: 'Revisar', r: `/aprendizagem?aba=recomposicao&turma=${x.turma_id}&comp=${x.comp_id}` })),
    d.semana_seguinte.length > 0 && { i: '📅', t: `Próxima semana ainda sem plano: ${d.semana_seguinte.join('; ')}`, b: 'Planejar', r: '/plano-semanal' },
  ].filter(Boolean)
  const abertas = d.intervencoes.filter((x) => !x.vencida)
  return (
    <section className="jd">
      <h2>{saudacao()}, {perfil.nome?.split(' ')[0] || 'professor(a)'}!</h2>
      <div className="linha entre"><p className="dica">Minha Jornada Docente · {fmtData(d.hoje)} · <b>{rede ? rotuloVinculo(perfil.escolas) : perfil.ativa ? rotuloVinculo(perfil.ativa) : 'Todas as minhas escolas'}</b></p>{!rede && <Link className="btn-secundario" to="/vinculo">Trocar escola</Link>}</div>
      <div className="linha jd-acoes">{[['/aprendizagem?registrar=1', '✍️', 'Registrar evidência'], ['/plano-semanal', '📅', 'Plano semanal'], ['/planner', '📒', 'Planner'], ['/sala/atividade/nova', '🎯', 'Criar atividade'], ['/documentos', '📄', 'Documentos']].map(([r, i, t]) => <Link key={r} to={r} className="acao-rapida"><span>{i}</span>{t}</Link>)}</div>
      {!d.turmas && rede && <p className="aviso">Você ainda não está vinculado a nenhuma turma neste ano. Peça o vínculo ao pedagogo.</p>}
      {!d.turmas && !rede && <p className="aviso">Você ainda não tem turmas {perfil.ativa ? 'nesta escola' : 'neste ano'}. <Link className="btn-secundario" to="/minhas-turmas">Criar turma</Link></p>}
      <div className="jd-grade">
        <div className="cartao jd-largo">
          <h3>🔔 Sua atenção agora</h3>
          {atencao.length ? <ul>{atencao.map((x, k) => <li key={k}><span>{x.i} {x.t}</span><Link className="btn-secundario" to={x.r}>{x.b}</Link></li>)}</ul> : <p>Tudo em dia por aqui. 👏</p>}
        </div>
        <div className="cartao">
          <h3>☀️ Hoje</h3>
          {!d.aulas.length && !d.compromissos.length && <p className="dica">Nenhuma aula planejada nem compromisso para hoje.</p>}
          <ul>{d.aulas.map((x, k) => <li key={k}><span><b>{x.turma} · {x.comp}</b><small>{x.conteudo || 'Sem conteúdo no plano'}</small></span>{x.chamada ? <span className="selo ok">Chamada feita</span> : <Link className="btn-secundario" to="/frequencia">Chamada</Link>}</li>)}
            {d.compromissos.map((x, k) => <li key={'c' + k}><span><b>📒 {x.titulo}</b><small>{x.dia_inteiro ? 'Dia inteiro' : hora(x.inicio)}{x.prioridade === 'alta' ? ' · prioridade alta' : ''}</small></span></li>)}</ul>
        </div>
        <div className="cartao">
          <h3>🗓️ Próximas aulas</h3>
          {d.proximas.length ? <ul>{d.proximas.map((x, k) => <li key={k}><span><b>{fmtData(x.data).slice(0, 5)} · {x.turma} · {x.comp}</b><small>{x.conteudo || 'Sem conteúdo no plano'}</small></span></li>)}</ul> : <p className="dica">Nenhuma aula planejada para os próximos 7 dias.</p>}
        </div>
        <div className="cartao">
          <h3>🧭 Aprendizagem</h3>
          {d.habilidades > 0 ? <p><b>{d.com_evidencia}</b> de <b>{d.habilidades}</b> habilidades dos seus planos do ano já têm evidência registrada. <small className="dica">É um retrato do percurso, não uma nota.</small></p> : <p className="dica">As habilidades aparecem aqui depois do plano trimestral.</p>}
          {abertas.length > 0 && <ul>{abertas.map((x, k) => <li key={k}><span><b>{x.titulo}</b><small>{x.turma}{x.revisao ? ' · revisão em ' + fmtData(x.revisao) : ''}</small></span></li>)}</ul>}
          <div className="linha"><Link className="btn-secundario" to="/aprendizagem">Mapa da aprendizagem</Link><Link className="btn-secundario" to="/aprendizagem?aba=coerencia">Pontos para conferir</Link></div>
        </div>
        <div className="cartao">
          <h3>✍️ Últimas evidências</h3>
          {d.evidencias.length ? <ul>{d.evidencias.map((x, k) => <li key={k}><span><b>{fmtData(x.data).slice(0, 5)} · {x.turma} · {x.habilidade}</b><small>{x.texto}</small></span></li>)}</ul> : <p className="dica">Nenhuma evidência registrada ainda.</p>}
        </div>
        <Pulso />
      </div>
    </section>
  )
}
