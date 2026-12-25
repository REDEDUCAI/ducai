import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

// Códigos individuais da turma, para as atividades online (formato parecido com o das provas)
export default function CodigosTurma({ turma, nomeTurma }) {
  const [aberto, setAberto] = useState(false)
  const [alunos, setAlunos] = useState(null)
  const carregar = () => supabase.from('alunos').select('id,numero,nome,codigo_acesso').eq('turma_id', turma).eq('ativo', true).order('numero').then(({ data }) => setAlunos(data || []))
  useEffect(() => {
    setAlunos(null)
    if (aberto && turma) carregar()
  }, [aberto, turma])

  // Janela própria: imprime só os recortes, um por aluno
  function imprimir() {
    const j = window.open('', '_blank')
    if (!j) return
    const d = j.document
    d.title = 'Códigos ' + (nomeTurma || '')
    const estilo = d.createElement('style')
    estilo.textContent = '@page{margin:1.5cm}body{font-family:Arial,sans-serif;margin:0;display:grid;grid-template-columns:1fr 1fr 1fr}div{border:1px dashed #555;padding:10px;break-inside:avoid;font-size:12px}b{display:block;font-size:20px;letter-spacing:2px;margin-top:4px}'
    d.head.append(estilo)
    for (const a of alunos) {
      const q = d.createElement('div'), c = d.createElement('b')
      q.textContent = `${nomeTurma || ''} · ${a.numero ?? ''}. ${a.nome}`; c.textContent = a.codigo_acesso; q.append(c); d.body.append(q)
    }
    j.focus(); j.print()
  }

  async function trocar(a) {
    if (!window.confirm(`Gerar novo código para ${a.nome}? O atual deixa de valer.`)) return
    const { data, error } = await supabase.rpc('novo_codigo_aluno', { p_aluno: a.id })
    if (error) return window.alert('Não foi possível trocar: ' + error.message)
    setAlunos((l) => l.map((x) => (x.id === a.id ? { ...x, codigo_acesso: data } : x)))
  }

  async function gerar() {
    if (!window.confirm('Gerar novos códigos para a turma toda? Os atuais deixam de valer.')) return
    const { error } = await supabase.rpc('novos_codigos_turma', { p_turma: turma })
    if (error) return window.alert('Não foi possível gerar: ' + error.message)
    carregar()
  }

  if (!turma) return null
  return (
    <details onToggle={(e) => setAberto(e.currentTarget.open)}>
      <summary>Códigos dos alunos desta turma</summary>
      {!alunos ? <p className="dica">Carregando...</p> : !alunos.length ? <p className="dica">Essa turma ainda não tem estudantes cadastrados.</p> : <>
        <p className="linha"><button type="button" onClick={imprimir}>Imprimir códigos</button><button type="button" className="link" onClick={gerar}>Gerar novos códigos da turma</button></p>
        <div style={{ overflowX: 'auto' }}><table className="cc-tabela"><thead><tr><th>Nº</th><th>Estudante</th><th>Código</th><th></th></tr></thead>
          <tbody>{alunos.map((a) => <tr key={a.id}><td>{a.numero}</td><td>{a.nome}</td><td><b>{a.codigo_acesso}</b></td><td><button type="button" className="link" onClick={() => trocar(a)}>Novo código</button></td></tr>)}</tbody></table></div>
        <p className="dica">O código é o mesmo em todas as atividades online. Entregue a cada aluno só o dele; se vazar, gere um novo.</p>
      </>}
    </details>)
}
