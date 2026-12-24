import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { ANO_LETIVO } from '../lib/ano'
import { useSessao } from '../lib/sessao'

// Resumo da escola na página Início (pedido do usuário, 21/12/2026): turmas, alunos, alunos por turma e turno.
export default function ResumoEscola({ escolaId }) {
  const { perfil } = useSessao()
  const [d, setD] = useState(null)
  useEffect(() => {
    if (!escolaId) return
    Promise.all([
      supabase.from('turmas').select('id,nome,turno,serie,pedagogo_id,alunos!alunos_turma_id_fkey(id,ativo,estudante_id)').eq('escola_id', escolaId).is('dono_id', null).eq('ano_letivo', ANO_LETIVO).order('nome'),
      supabase.from('vinculos').select('professor_id,turmas!inner(escola_id,nome)').eq('turmas.escola_id', escolaId).is('turmas.dono_id', null),
    ]).then(([t, v]) => {
      // Turmas de teste não entram nos números (23/12/2026)
      const turmas = (t.data || []).filter((x) => !/teste/i.test(x.nome)).map((x) => ({ ...x, n: (x.alunos || []).filter((a) => a.ativo).length }))
      setD({ turmas, profs: new Set((v.data || []).filter((x) => !/teste/i.test(x.turmas.nome)).map((x) => x.professor_id)).size })
    })
  }, [escolaId])
  if (!d) return null
  const total = d.turmas.reduce((s, x) => s + x.n, 0)
  const porTurno = {}
  for (const x of d.turmas) { const k = x.turno || 'Sem turno'; porTurno[k] = { t: (porTurno[k]?.t || 0) + 1, a: (porTurno[k]?.a || 0) + x.n } }
  const turnos = Object.entries(porTurno)
  const comAluno = d.turmas.filter((x) => x.n).length
  const media = comAluno ? (Math.round((total / comAluno) * 10) / 10).toLocaleString('pt-BR') : 0
  const max = Math.max(1, ...d.turmas.map((x) => x.n))
  return (
    <div className="cartao resumo-escola">
      <div className="linha entre"><h3>Resumo da escola · {ANO_LETIVO}</h3><Link className="botao" to="/painel-escola">Painel da escola</Link></div>
      <div className="pe-grade">
        <div className="pe-card"><b>{d.turmas.length}</b><span>turmas</span></div>
        <div className="pe-card"><b>{total}</b><span>alunos ativos</span></div>
        <div className="pe-card"><b>{media}</b><span>alunos por turma (média das turmas com alunos)</span></div>
        <div className="pe-card"><b>{d.profs}</b><span>{d.profs === 1 ? 'professor' : 'professores'} com turma</span></div>
        <div className={'pe-card ' + (d.turmas.some((x) => !x.n) ? 'alerta' : 'ok')}><b>{d.turmas.filter((x) => !x.n).length}</b><span>{d.turmas.filter((x) => !x.n).length === 1 ? 'turma' : 'turmas'} sem aluno</span></div>
        {(perfil.secretaria || perfil.papel === 'admin') && <div className={'pe-card ' + (d.turmas.some((x) => !x.pedagogo_id) ? 'alerta' : 'ok')}><b>{d.turmas.filter((x) => !x.pedagogo_id).length}</b><span>turmas sem pedagogo supervisor</span></div>}
      </div>
      {turnos.length > 0 && <p className="dica">Por turno: {turnos.map(([k, v]) => `${k}: ${v.t} ${v.t === 1 ? 'turma' : 'turmas'}, ${v.a} ${v.a === 1 ? 'aluno' : 'alunos'}`).join(' · ')}</p>}
      <div className="barras-turmas">{d.turmas.map((t) => (
        <Link key={t.id} to={'/turmas/' + t.id} className="barra-turma" title={`${t.nome}: ${t.n} alunos`}>
          <span className="bt-nome">{t.nome}</span><span className="bt-trilho"><span className="bt-barra" style={{ width: (t.n / max) * 100 + '%' }} /></span><b>{t.n}</b>
        </Link>))}</div>
    </div>
  )
}
