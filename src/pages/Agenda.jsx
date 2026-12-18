import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { useOpcoes } from '../lib/opcoes'
import { segundaDe } from '../lib/semana'
import { destaqueDe, textoDestaque } from '../lib/destaques'

// Agenda da turma (Nota 10): o que cada disciplina vai trabalhar na semana, com os destaques do plano semanal.
// Cada disciplina imprime o seu cartão (o planejamento sai em dias diferentes) para afixar na sala.
const COR = { LP: '#1f6feb', MA: '#cf222e', CI: '#1a7f37', HI: '#9a6700', GE: '#0e7490', AR: '#8250df', EF: '#d4560b', LI: '#bf3989' }
const iso = (d) => d.toLocaleDateString('sv-SE')
const mais = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d) }
const br = (s) => s.split('-').reverse().slice(0, 2).join('/')

export default function Agenda() {
  const { perfil } = useSessao()
  const { opcoes } = useOpcoes(perfil)
  const turmas = [...new Map((opcoes || []).map((o) => [o.turma.id, o.turma])).values()].sort((a, b) => a.nome.localeCompare(b.nome))
  const [turma, setTurma] = useState('')
  const [semana, setSemana] = useState(iso(segundaDe()))
  const [planos, setPlanos] = useState(null)
  const [imprimir, setImprimir] = useState(null)
  useEffect(() => { if (!turma && turmas.length) setTurma(turmas[0].id) }, [turmas.length])
  useEffect(() => {
    if (!turma) return
    setPlanos(null)
    supabase.from('planos_semanais').select('id,conteudos,destaques,status,componentes(codigo,nome),perfis!professor_id(nome)').eq('turma_id', turma).eq('semana_inicio', semana)
      .then(({ data }) => setPlanos((data || []).sort((a, b) => a.componentes.nome.localeCompare(b.componentes.nome))))
  }, [turma, semana])
  useEffect(() => { if (imprimir) { const t = setTimeout(() => { window.print(); setImprimir(null) }, 300); return () => clearTimeout(t) } }, [imprimir])
  if (!opcoes) return <p>Carregando...</p>
  const nomeTurma = turmas.find((t) => t.id === turma)?.nome || ''
  const lista = imprimir === 'todas' ? planos : (planos || []).filter((p) => p.id === imprimir)
  return (
    <section>
      <h2>📅 Agenda da turma</h2>
      <p className="dica nao-imprimir">O que cada disciplina vai trabalhar na semana, a partir do plano semanal. Provas e recuperação paralela aparecem em vermelho. Imprima o cartão da sua disciplina assim que fizer o planejamento e afixe na sala.</p>
      <div className="linha nao-imprimir">
        <label className="campo">Turma<select value={turma} onChange={(e) => setTurma(e.target.value)}>{turmas.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}</select></label>
        <button className="link" onClick={() => setSemana(mais(semana, -7))}>◀ Semana anterior</button>
        <b>{br(semana)} a {br(mais(semana, 4))}</b>
        <button className="link" onClick={() => setSemana(mais(semana, 7))}>Próxima semana ▶</button>
        {planos?.length > 1 && <button onClick={() => setImprimir('todas')}>🖨️ Imprimir todas</button>}
      </div>
      {!planos ? <p>Carregando...</p> : !planos.length ? <p className="aviso">Nenhum plano semanal desta turma nesta semana.</p> : (
        <div className="agenda-grade nao-imprimir">{planos.map((p) => <Cartao key={p.id} p={p} turma={nomeTurma} semana={semana} onImprimir={() => setImprimir(p.id)} />)}</div>
      )}
      <div className={'agenda-imprimir' + (imprimir ? ' ativa' : '')}>{imprimir && lista.map((p) => <Cartao key={p.id} p={p} turma={nomeTurma} semana={semana} />)}</div>
    </section>
  )
}

function Cartao({ p, turma, semana, onImprimir }) {
  const cor = COR[p.componentes.codigo] || '#444'
  const ds = (p.destaques || []).slice().sort((a, b) => (a.data || '').localeCompare(b.data || ''))
  const alertas = ds.filter((x) => destaqueDe(x.tipo)?.alerta), outros = ds.filter((x) => !destaqueDe(x.tipo)?.alerta)
  return (
    <div className="agenda-card" style={{ '--cor': cor }}>
      <h3>{p.componentes.nome}</h3>
      <small>{turma} · semana de {br(semana)} a {br(mais(semana, 4))}{p.perfis?.nome ? ` · Prof. ${p.perfis.nome.split(' ')[0]}` : ''}</small>
      {alertas.map((x) => <div key={x.tipo} className="alerta">⚠️ {textoDestaque(x)}</div>)}
      {p.conteudos && <p><b>Nesta semana:</b> {p.conteudos}</p>}
      {outros.map((x) => <div key={x.tipo} className="item" style={{ borderColor: destaqueDe(x.tipo)?.cor }}>{textoDestaque(x)}</div>)}
      {onImprimir && <button className="link" onClick={onImprimir}>🖨️ Imprimir esta disciplina</button>}
    </div>
  )
}
