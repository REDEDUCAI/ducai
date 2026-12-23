import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { SITUACOES_APL } from '../components/Aplicacao'
import { trimestresDaRede } from '../lib/turnos'

const iso = (d) => d.toISOString().slice(0, 10)
const segunda = (s) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return iso(d) }
const soma = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d) }
const fmt = (s) => s.split('-').reverse().join('/')

// Painel do pedagogo: ciclo semanal (previsto na semana N, acompanhamento na N+1) e relatórios para imprimir
export default function Acompanhamento() {
  const { perfil } = useSessao()
  const admin = perfil.papel === 'admin'
  const [escolas, setEscolas] = useState([])
  const [escola, setEscola] = useState(perfil.escola_id || '')
  const [semana, setSemana] = useState(soma(segunda(iso(new Date())), -7))
  const [linhas, setLinhas] = useState([])
  const [modo, setModo] = useState('acompanhamento')
  const [msg, setMsg] = useState('')
  const nomeEscola = escolas.find((e) => e.id === escola)?.nome || perfil.escolas?.nome || ''

  // antes do início do ano letivo, abre a 1ª semana do 1º trimestre
  useEffect(() => { trimestresDaRede(perfil).then(({ data }) => { const t = (data || [])[0]; if (t && iso(new Date()) < t.inicio) setSemana(segunda(t.inicio)) }) }, [])
  useEffect(() => { if (admin) supabase.from('escolas').select('id,nome').eq('modo', 'institucional').order('nome').then(({ data }) => setEscolas(data || [])) }, [])
  useEffect(() => {
    if (!escola) return
    supabase.rpc('painel_semana', { p_escola: escola, p_semana: semana }).then(({ data, error }) => { setLinhas(data || []); setMsg(error ? 'Erro: ' + error.message : '') })
  }, [escola, semana])

  const comPlano = linhas.filter((l) => l.plano_id)
  const n = (s) => comPlano.filter((l) => l.situacao === s).length
  const semRegistro = comPlano.filter((l) => !l.situacao).length
  const motivos = { escola: comPlano.filter((l) => l.motivo_origem === 'escola').length, sala: comPlano.filter((l) => l.motivo_origem === 'sala').length }
  const resumo = (l) => [l.habilidades?.join(', '), l.conteudos].filter(Boolean).join(' · ')
  const imprimir = (m) => { setModo(m); setTimeout(() => window.print(), 100) }

  return (
    <section className="acomp">
      <div className="topo-pagina">
        <h2 className="nao-imprimir">Acompanhamento da aplicação</h2>
        <p className="dica nao-imprimir">Semana N: o professor registra o previsto no plano semanal. Semana N+1: o professor registra a aplicação e o pedagogo faz a devolutiva. Por padrão abre a semana passada.</p>
        <div className="linha nao-imprimir">
          {admin && <select value={escola} onChange={(e) => setEscola(e.target.value)}><option value="">Escola</option>{escolas.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</select>}
          <button className="link" onClick={() => setSemana(soma(semana, -7))}>‹ Semana anterior</button>
          <label className="dica">Semana de <input type="date" value={semana} onChange={(e) => e.target.value && setSemana(segunda(e.target.value))} /></label>
          <button className="link" onClick={() => setSemana(soma(semana, 7))}>Próxima semana ›</button>
        </div>
      </div>
      {msg && <p className="aviso">{msg}</p>}

      <div className="acomp-cards nao-imprimir">
        <div><b>{linhas.length}</b>vínculos</div><div><b>{comPlano.length}</b>com plano</div><div className="q-alta"><b>{linhas.length - comPlano.length}</b>sem plano</div>
        <div className="sit-aplicado"><b>{n('aplicado')}</b>aplicados</div><div className="sit-parcial"><b>{n('parcial')}</b>parciais</div><div className="sit-nao_aplicado"><b>{n('nao_aplicado')}</b>não aplicados</div><div><b>{semRegistro}</b>sem registro</div>
      </div>
      <div className="linha nao-imprimir">
        <button onClick={() => imprimir('previsto')}>🖨 Registro dos previstos</button>
        <button onClick={() => imprimir('acompanhamento')}>🖨 Relatório de acompanhamento</button>
      </div>

      <div className="pdf">
        <div className="so-imprimir">
          <h3 className="centro">{nomeEscola.toUpperCase()}</h3>
          <h3 className="centro">{modo === 'previsto' ? 'REGISTRO DOS PLANEJAMENTOS PREVISTOS' : 'RELATÓRIO DE ACOMPANHAMENTO DOS PLANEJAMENTOS'}</h3>
          <p>Semana: {fmt(semana)} a {fmt(soma(semana, 4))} · Emitido em: {new Date().toLocaleDateString('pt-BR')} · Pedagogo(a): {perfil.nome}</p>
        </div>
        <table className="acomp-tab em-cartoes">
          <thead>{modo === 'previsto'
            ? <tr><th>Professor(a)</th><th>Turma</th><th>Componente</th><th>Habilidades / objetos</th><th>Atividades previstas</th><th>Avaliação prevista</th><th>Aulas</th></tr>
            : <tr><th>Professor(a)</th><th>Turma</th><th>Componente</th><th>Previsto (resumo)</th><th>Situação</th><th>Evidências</th><th>Motivo</th><th>Replanejamento</th><th>Devolutiva</th></tr>}</thead>
          <tbody>{linhas.map((l, i) => modo === 'previsto'
            ? <tr key={i}><td>{l.professor}</td><td>{l.turma}</td><td>{l.componente}</td><td>{l.plano_id ? resumo(l) : <i>sem plano registrado</i>}</td><td>{l.atividades}</td><td>{l.avaliacao}</td><td>{l.aulas_previstas}</td></tr>
            : <tr key={i}><td>{l.professor}</td><td>{l.turma}</td><td>{l.componente}</td><td>{l.plano_id ? resumo(l) : <i>sem plano registrado</i>}</td>
                <td>{l.situacao ? <span className={'selo sit-' + l.situacao}>{SITUACOES_APL[l.situacao]}</span> : l.plano_id ? 'sem registro' : '—'}</td>
                <td>{(l.evidencias || []).join(', ')}</td><td>{l.motivo ? `${l.motivo_origem === 'escola' ? '(da escola) ' : l.motivo_origem === 'sala' ? '(da sala) ' : ''}${l.motivo}` : ''}</td><td>{l.replanejamento}</td><td>{l.devolutiva}</td></tr>)}</tbody>
        </table>
        {!linhas.length && <p className="dica">Nenhum professor vinculado às turmas desta escola.</p>}
        {modo === 'acompanhamento' && <div className="so-imprimir">
          <p><b>Síntese da semana:</b> {comPlano.length} planejamentos previstos; {n('aplicado')} aplicados; {n('parcial')} parciais; {n('nao_aplicado')} não aplicados; {semRegistro} sem registro. Motivos: {motivos.escola} da escola, {motivos.sala} da sala de aula.</p>
          <p><b>Aprendizagem observada / estudantes para recuperação paralela:</b> ____________________________________________</p>
          <p><b>Pontos fortes a reconhecer:</b> ____________________________________________</p>
          <p><b>Apoio do pedagogo e encaminhamentos:</b> ____________________________________________</p>
          <p>Assinaturas: pedagogo(a) ____________________ · direção ____________________</p>
        </div>}
      </div>
    </section>
  )
}
