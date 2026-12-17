import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { ANO } from '../lib/diario'

// Nova matrícula: a secretaria informa o nome e escolhe a turma. Turma consolidada: próximo número da chamada;
// turma em organização (virada do ano): a chamada fica em ordem alfabética.
export default function Matricula() {
  const [turmas, setTurmas] = useState([])
  const [f, setF] = useState({ nome: '', turma: '' })
  const [msg, setMsg] = useState('')
  useEffect(() => {
    supabase.from('turmas').select('id,nome,serie,turno,liberada').is('dono_id', null).eq('ano_letivo', ANO).order('nome').then(({ data }) => setTurmas(data || []))
  }, [])
  async function matricular(e) {
    e.preventDefault()
    if (!f.turma) return setMsg('Erro: escolha a turma.')
    const { error } = await supabase.rpc('matricular_aluno', { p_turma: f.turma, p_nome: f.nome })
    const t = turmas.find((x) => x.id === f.turma)
    if (error) return setMsg('Erro: ' + error.message)
    const { data } = await supabase.from('alunos').select('numero').eq('turma_id', f.turma).eq('nome', f.nome.trim()).eq('ativo', true).limit(1)
    setMsg(`${f.nome.trim()} matriculado(a) no ${t.nome}${data?.[0]?.numero ? `, nº ${data[0].numero} da chamada` : ''}.`)
    setF({ ...f, nome: '' })
  }
  return (
    <section>
      <h2>Nova matrícula</h2>
      <p className="dica">Ano letivo {ANO}. Em turma já liberada para a equipe, o aluno entra com o próximo número da chamada. Em turma ainda em organização (virada do ano), a chamada fica em ordem alfabética.</p>
      <form className="cartao" onSubmit={matricular}>
        <label className="campo">Nome completo do aluno<input value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} required /></label>
        <label className="campo">Turma<select value={f.turma} onChange={(e) => setF({ ...f, turma: e.target.value })} required>
          <option value="">Escolha a turma…</option>
          {turmas.map((t) => <option key={t.id} value={t.id}>{t.nome}{t.serie ? ` · ${t.serie}` : ''}{t.turno ? ` · ${t.turno}` : ''}{t.liberada ? '' : ' (em organização)'}</option>)}
        </select></label>
        <div className="linha"><button>Matricular</button></div>
        {msg && <p className={msg.startsWith('Erro') ? 'aviso' : 'ok'}>{msg}</p>}
      </form>
    </section>
  )
}
