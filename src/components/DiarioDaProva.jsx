import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { num } from '../lib/provas'

// A nota vai para o diário sozinha quando a prova é corrigida (0340). Aqui o professor vê para onde vai e o motivo quando não vai
export default function DiarioDaProva({ p, versao }) {
  const [d, setD] = useState(null)
  const [erro, setErro] = useState('')
  async function ler(aplicar, av, fora) {
    const { data, error } = await supabase.rpc('prova_diario', { p_prova: p.id, ...(aplicar ? { p_aplicar: true, p_av: av || null, p_fora: !!fora } : {}) })
    setErro(error ? error.message : ''); if (data) setD(data)
  }
  useEffect(() => { ler() }, [p.id, versao])
  if (erro) return <p className="aviso">Diário: {erro}</p>
  if (!d) return null
  if (p.tipo === 'diagnostica') return <p className="dica">📒 A diagnóstica não entra na nota do diário. O resultado aparece em Resultados.</p>
  const especial = p.tipo === 'final' || p.tipo === 'noa'
  const faltam = d.corrigidas - d.lancadas
  function escolher(v) {
    const troca = v && v !== 'fora' && d.corrigidas > 0
    if (troca && !window.confirm('As notas das provas já corrigidas vão para esta avaliação e substituem o que houver nela para esses alunos. Continuar?')) return
    ler(true, v === 'fora' ? null : v, v === 'fora')
  }
  return (
    <div className="cartao nao-imprimir">
      {especial
        ? <p>📒 A nota vai sozinha para <b>{p.tipo === 'noa' ? 'a NOA' : 'a recuperação final'}</b> em Diário › Notas.</p>
        : <label className="campo">📒 A nota vai sozinha para o diário, em
          <select value={d.fora ? 'fora' : d.avaliacao || ''} onChange={(e) => escolher(e.target.value)}>
            <option value="">Escolha a avaliação</option>
            {d.opcoes.map((a) => <option key={a.id} value={a.id}>{a.trimestre}º tri · {a.nome} (vale {num(a.valor)})</option>)}
            <option value="fora">Não lançar no diário</option>
          </select></label>}
      {d.motivo && <p className="aviso">⚠️ {d.motivo} {!d.opcoes.length && !especial && <Link to="/notas">Criar avaliações em Notas</Link>}</p>}
      {!d.fora && d.corrigidas > 0 && <p className="dica">{d.lancadas} de {d.corrigidas} prova(s) corrigida(s) com nota no diário.{p.tipo === 'paralela' && ' A paralela só conta para quem ficou abaixo da média.'}</p>}
      {!d.fora && faltam > 0 && !d.motivo && p.tipo !== 'paralela' && <button onClick={() => ler(true, d.avaliacao)}>Lançar as que faltam</button>}
    </div>
  )
}
