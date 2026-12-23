import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { useOpcoes } from '../lib/opcoes'
import { modoDe } from '../lib/modo'
import SemTurma from '../components/SemTurma'

// Diário › Emitir boletim (pedido do usuário, 21/12/2026): boletim por aluno, em tabela, folha vertical, com timbrado.
const turmasDe = (opcoes) => [...new Map((opcoes || []).map((o) => [o.turma.id, o.turma])).values()].sort((a, b) => a.nome.localeCompare(b.nome))

export default function Boletim() {
  const { perfil } = useSessao()
  const { opcoes } = useOpcoes(perfil)
  const turmas = turmasDe(opcoes)
  const [turma, setTurma] = useState('')
  const [alunos, setAlunos] = useState([])
  const [aluno, setAluno] = useState('')
  useEffect(() => { if (!turma && turmas.length === 1) setTurma(turmas[0].id) }, [turmas.length])
  useEffect(() => {
    setAluno(''); setAlunos([])
    if (turma) supabase.from('alunos').select('id,numero,nome').eq('turma_id', turma).eq('ativo', true).order('numero').order('nome').then(({ data }) => setAlunos(data || []))
  }, [turma])
  const pessoal = modoDe(perfil) === 'autonomo'
  if (pessoal && opcoes && !turmas.length) return <SemTurma />
  const emitir = (al) => window.open(`/relatorios/imprimir?tipo=boletim&turma=${turma}${al ? '&aluno=' + al : ''}`, '_blank')
  return (
    <section>
      <div className="topo-pagina">
        <h2>{pessoal ? 'Boletim' : 'Emitir boletim'}</h2>
        {pessoal ? <p className="dica">Notas e faltas das suas disciplinas, uma folha por aluno. É um documento seu, para conversar com o aluno e a família: não substitui o boletim oficial da escola.</p> : <p className="dica">Escolha a turma e o aluno. O boletim sai em tabela, na folha vertical, com o timbrado da escola, as notas de cada trimestre, recuperação final, NOA, faltas e situação.</p>}
        <div className="linha filtros-alinhados">
          <label className="campo">Turma <select value={turma} onChange={(e) => setTurma(e.target.value)}><option value="">Escolha…</option>{turmas.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}</select></label>
          <label className="campo">Aluno(a) <select value={aluno} onChange={(e) => setAluno(e.target.value)} disabled={!alunos.length}><option value="">Escolha…</option>{alunos.map((a) => <option key={a.id} value={a.id}>{a.numero ? a.numero + ' · ' : ''}{a.nome}</option>)}</select></label>
          <button disabled={!aluno} onClick={() => emitir(aluno)}>🖨 Emitir boletim</button>
          <button className="link" disabled={!alunos.length} onClick={() => emitir('')}>Boletins da turma toda</button>
        </div>
      </div>
    </section>
  )
}
