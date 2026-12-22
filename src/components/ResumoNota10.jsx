import { ANO_LETIVO } from '../lib/ano'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { escolaDoContexto, modoDe } from '../lib/modo'
import { trimestresDaRede } from '../lib/turnos'

// Área de trabalho: atalhos de avaliação e destaques do Programa Nota 10 (prévia do trimestre atual)
export default function ResumoNota10({ perfil }) {
  const escola = escolaDoContexto(perfil)
  const autonomo = modoDe(perfil) === 'autonomo' // o Programa Nota 10 existe só na escola
  const [r, setR] = useState(null)
  useEffect(() => {
    if (!escola || autonomo) return
    trimestresDaRede(perfil).then(async ({ data }) => {
      const hoje = new Date().toISOString().slice(0, 10)
      const t = (data || []).find((x) => hoje <= x.fim) || (data || []).at(-1)
      const n = t?.numero || 1
      const { data: d } = await supabase.rpc('nota10', { p_escola: escola, p_ano: ANO_LETIVO, p_tri: n })
      setR({ tri: n, turma: d?.turmas?.find((x) => x.nota != null), aluno: d?.alunos?.find((x) => x.nota != null), nomes: Object.fromEntries((d?.turmas || []).map((x) => [x.id, x.nome])) })
    })
  }, [escola])
  const avaliacoes = (
    <div className="cartao">
      <h3>📝 Avaliações</h3>
      <div className="linha">
        <Link className="botao" to="/provas/nova">+ Criar prova</Link>
        <Link className="botao link" to="/provas">Minhas provas</Link>
        <Link className="botao link" to="/questoes">Banco de questões</Link>
      </div>
    </div>
  )
  if (autonomo) return avaliacoes
  return (
    <div className="duas-colunas">
    {avaliacoes}
    <div className="cartao">
      <div className="linha entre"><h3>🏆 Programa Nota 10</h3><Link className="btn-secundario" to="/nota10">Abrir Nota 10 <span aria-hidden="true">→</span></Link></div>
      {!r && <p className="dica">Ranking das turmas, conduta e destaques do trimestre.</p>}
      {r && <div className="destaques">
        <div className="cartao dest mini"><small>🏆 Turma Nota 10 · {r.tri}º trimestre (prévia)</small><b>{r.turma ? r.turma.nome : '—'}</b><span>{r.turma ? r.turma.nota + ' pontos' : 'Aparece quando houver provas corrigidas.'}</span></div>
        <div className="cartao dest mini"><small>⭐ Aluno Nota 10 da escola (prévia)</small><b>{r.aluno ? r.aluno.nome : '—'}</b><span>{r.aluno ? `${r.nomes[r.aluno.turma_id] || ''} · ${r.aluno.nota} pontos` : 'Aparece quando houver provas corrigidas.'}</span></div>
      </div>}
    </div>
    </div>
  )
}
