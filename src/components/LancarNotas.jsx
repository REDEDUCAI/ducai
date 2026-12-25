import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { notaDe, num } from '../lib/provas'
import { corte } from '../lib/modelo'
import { ANO } from '../lib/diario'

// Leva as notas da prova corrigida para o diário, sem digitar de novo. A nota é convertida para o valor da avaliação escolhida
export default function LancarNotas({ p, linhas, abertas }) {
  const paralela = p.tipo === 'paralela'
  const vale = !['diagnostica', 'final', 'noa'].includes(p.tipo)
  const [tri, setTri] = useState(p.trimestre || 1)
  const [avs, setAvs] = useState(null)
  const [av, setAv] = useState('')
  const [msg, setMsg] = useState('')

  useEffect(() => {
    if (!vale) return
    supabase.from('notas_avaliacoes').select('id,nome,valor,sem_paralela').eq('turma_id', p.turma_id).eq('componente_id', p.componente_id).eq('ano_letivo', ANO).eq('trimestre', tri).order('ordem')
      .then(({ data }) => { setAvs(data || []); setAv((data || []).find((a) => a.nome.trim().toLowerCase() === p.titulo.trim().toLowerCase())?.id || ''); setMsg('') })
  }, [p.id, tri])

  if (!vale || !avs) return null

  async function lancar() {
    const a = avs.find((x) => x.id === av)
    const tabela = paralela ? 'notas_paralela' : 'notas_lancamentos'
    let novas = linhas.filter((x) => x.corrigido_em).map((x) => ({ avaliacao_id: a.id, aluno_id: x.aluno_id, nota: Math.min(Number(a.valor), Math.round((notaDe(p, x) / p.valor) * a.valor * 100) / 100), ...(paralela ? { nao_fez: false } : {}) }))
    if (paralela) {
      // A paralela só vale para quem ficou abaixo da média na avaliação
      const { data, error } = await supabase.from('notas_lancamentos').select('aluno_id,nota').eq('avaliacao_id', a.id)
      if (error) return setMsg('Erro: ' + error.message)
      const baixo = new Set(data.filter((x) => x.nota < a.valor * corte()).map((x) => x.aluno_id))
      novas = novas.filter((x) => baixo.has(x.aluno_id))
      if (!novas.length) return setMsg('Erro: nenhum aluno corrigido ficou abaixo da média nesta avaliação.')
    }
    const { data: ja, error: e1 } = await supabase.from(tabela).select('aluno_id').eq('avaliacao_id', a.id)
    if (e1) return setMsg('Erro: ' + e1.message)
    const trocam = novas.filter((x) => ja.some((y) => y.aluno_id === x.aluno_id)).length
    if (trocam && !window.confirm(`${trocam} aluno(s) já têm nota em "${a.nome}"${paralela ? ' (paralela)' : ''}. Substituir pela nota da prova?`)) return
    const { error } = await supabase.from(tabela).upsert(novas)
    setMsg(error ? 'Erro: ' + error.message : `✓ ${novas.length} nota(s) lançada(s) em "${a.nome}"${paralela ? ' como paralela' : ''}.`)
  }

  return (
    <div className="cartao nao-imprimir">
      <h3>📥 Lançar no diário</h3>
      <p className="dica">As notas vão direto para Diário › Notas, convertidas para o valor da avaliação escolhida. Não precisa digitar.</p>
      {abertas > 0 && <p className="aviso">Há questões abertas sem marcação: marque antes de lançar.</p>}
      <div className="linha">
        {!p.trimestre && <label className="campo">Trimestre<select value={tri} onChange={(e) => setTri(Number(e.target.value))}>{[1, 2, 3].map((n) => <option key={n} value={n}>{n}º</option>)}</select></label>}
        {avs.length > 0 ? <>
          <label className="campo">{paralela ? 'Paralela de qual avaliação' : 'Em qual avaliação'}<select value={av} onChange={(e) => { setAv(e.target.value); setMsg('') }}><option value="">Escolha</option>{avs.filter((a) => !paralela || !a.sem_paralela).map((a) => <option key={a.id} value={a.id}>{a.nome} (vale {num(a.valor)})</option>)}</select></label>
          <button className="verde" disabled={!av || abertas > 0} onClick={lancar}>Lançar notas</button>
        </> : <span className="dica">Não há avaliação criada no {tri}º trimestre. <Link to="/notas">Criar em Notas</Link>.</span>}
      </div>
      {msg && <p className={msg.startsWith('Erro') ? 'aviso' : 'ok'}>{msg}</p>}
    </div>
  )
}
