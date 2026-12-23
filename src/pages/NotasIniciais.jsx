import { useEffect, useRef, useState } from 'react'
import { useAutoSalvar, StatusSalvo } from '../lib/autosalvar'
import { supabase } from '../lib/supabase'
import { PONTOS_TRIMESTRE } from '../lib/modelo'
import { useAlunos, num, ANO } from '../lib/diario'

// Notas e faltas externas (aluno que chega de outra escola): lançadas pelo pedagógico, por disciplina e trimestre.
// A nota externa soma com as avaliações do trimestre, até o valor do trimestre; as faltas somam na frequência.
const ORDEM = ['LP', 'HI', 'GE', 'CI', 'MA', 'EF', 'AR', 'LI']

export default function NotasIniciais() {
  const [turmas, setTurmas] = useState([])
  const [comps, setComps] = useState([])
  const [turma, setTurma] = useState('')
  const [aluno, setAluno] = useState('')
  const [v, setV] = useState({})
  const alunos = useAlunos(turma)
  useEffect(() => {
    supabase.from('turmas').select('id,nome').is('dono_id', null).eq('ano_letivo', ANO).eq('liberada', true).order('nome').then(({ data }) => setTurmas(data || []))
    supabase.from('componentes').select('id,codigo,nome').then(({ data }) => setComps((data || []).filter((c) => ORDEM.includes(c.codigo)).sort((a, b) => ORDEM.indexOf(a.codigo) - ORDEM.indexOf(b.codigo))))
  }, [])
  const ler = () => {
    if (!aluno) return setV({})
    supabase.from('notas_iniciais').select('*').eq('aluno_id', aluno).eq('ano_letivo', ANO).then(({ data }) =>
      setV(Object.fromEntries((data || []).flatMap((x) => [[x.componente_id + x.trimestre + 'n', x.nota === null ? '' : String(x.nota)], [x.componente_id + x.trimestre + 'f', x.faltas ? String(x.faltas) : '']]))))
  }
  useEffect(ler, [aluno])
  // Salvamento automático (pedido do usuário, 21/12/2026): salva só as células alteradas, logo após a digitação
  const sujas = useRef(new Set())
  const vRef = useRef(v); vRef.current = v
  const auto = useAutoSalvar(async () => {
    const lista = [...sujas.current]; sujas.current.clear()
    for (const chave of lista) {
      const [al, tu, cid, t] = chave.split('|'), c = comps.find((x) => x.id === cid), tri = Number(t)
      const n = num(vRef.current[cid + tri + 'n']), f = num(vRef.current[cid + tri + 'f'])
      if (n !== null && (isNaN(n) || n < 0 || n > PONTOS_TRIMESTRE[tri])) return `nota de ${c.nome} no ${tri}º trimestre vai de 0 a ${PONTOS_TRIMESTRE[tri]}.`
      if (f !== null && (isNaN(f) || f < 0 || !Number.isInteger(f))) return `faltas de ${c.nome} no ${tri}º trimestre precisam ser um número inteiro.`
      const chaveLinha = { aluno_id: al, componente_id: cid, ano_letivo: ANO, trimestre: tri }
      const r = n === null && !f
        ? await supabase.from('notas_iniciais').delete().match(chaveLinha)
        : await supabase.from('notas_iniciais').upsert({ ...chaveLinha, turma_id: tu, nota: n, faltas: f || 0 })
      if (r.error) return `${c.nome}, ${tri}º trimestre: ${r.error.message}`
    }
    return true
  })
  const campo = (cid, t, tipo) => {
    const k = cid + t + tipo
    return <input className="campo-ext" inputMode={tipo === 'n' ? 'decimal' : 'numeric'} placeholder={tipo === 'n' ? 'nota' : 'faltas'} value={v[k] ?? ''}
      onChange={(e) => { setV({ ...v, [k]: e.target.value }); sujas.current.add([aluno, turma, cid, t].join('|')); auto.agendar() }} onBlur={auto.agora} />
  }
  return (
    <section>
      <div className="topo-pagina">
        <h2>Notas e faltas externas</h2>
        <p className="dica">Para o aluno que chega de outra escola: registre as notas e as faltas trazidas do histórico ou da declaração de transferência. A nota externa soma com as avaliações do trimestre, até o valor do trimestre (30/30/40), e aparece como coluna em Diário › Notas. As faltas somam na frequência.</p>
        <div className="linha">
          <label className="campo">Turma<select value={turma} onChange={(e) => { setTurma(e.target.value); setAluno('') }}><option value="">Escolha…</option>{turmas.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}</select></label>
          <label className="campo">Aluno<select value={aluno} onChange={(e) => { auto.agora(); setAluno(e.target.value) }} disabled={!turma}><option value="">Escolha…</option>{alunos.map((a) => <option key={a.id} value={a.id}>{a.numero ? a.numero + ' · ' : ''}{a.nome}</option>)}</select></label>
        </div>
      </div>
      {aluno && <>
        <div className="rolagem"><table className="notas tabela-ext">
          <thead><tr><th rowSpan={2}>Componente</th>{[1, 2, 3].map((t) => <th key={t} colSpan={2}>{t}º trimestre<small>{PONTOS_TRIMESTRE[t]} pontos</small></th>)}</tr>
            <tr>{[1, 2, 3].map((t) => [<th key={t + 'n'}>Nota</th>, <th key={t + 'f'}>Faltas</th>])}</tr></thead>
          <tbody>{comps.map((c) => <tr key={c.id}><td>{c.nome}</td>{[1, 2, 3].map((t) => [<td key={t + 'n'}>{campo(c.id, t, 'n')}</td>, <td key={t + 'f'}>{campo(c.id, t, 'f')}</td>])}</tr>)}</tbody>
        </table></div>
        <div className="linha"><StatusSalvo estado={auto.estado} erro={auto.erro} /><small className="dica">Salva automaticamente enquanto você digita.</small></div>
      </>}
    </section>
  )
}
