import { supabase } from '../lib/supabase'

// Aviso ao professor: código tentado em outro aparelho enquanto estava em uso. Aparelho compartilhado não gera aviso.
export default function AvisoCodigos({ tipo, sessao, parts, alunos, depois }) {
  const nome = (id) => alunos.find((a) => a.id === id)?.nome || 'Estudante'
  const bloqueados = parts.filter((p) => p.bloqueios > 0)
  const travados = parts.filter((p) => p.erros >= 3)
  const semDados = parts.filter((p) => p.sem_dados)
  const usando = parts.filter((p) => p.aparelho || p.erros >= 3)
  async function liberar(aluno) {
    const { error } = await supabase.rpc('liberar_aparelho', { p_tipo: tipo, p_sessao: sessao, p_aluno: aluno })
    if (error) return window.alert('Não foi possível liberar: ' + error.message)
    depois()
  }
  return (<>
    {bloqueados.map((p) => <p key={p.aluno_id} className="aviso" role="status">⚠️ O código de {nome(p.aluno_id)} foi tentado em outro aparelho enquanto estava em uso.</p>)}
    {travados.map((p) => <p key={p.aluno_id} className="aviso" role="status">⚠️ {nome(p.aluno_id)} errou a verificação 3 vezes. Confira quem está usando o código e libere abaixo.</p>)}
    {semDados.length > 0 && <p className="dica">Verificação incompleta (falta data de nascimento ou filiação na ficha do aluno): {semDados.map((p) => nome(p.aluno_id)).join(', ')}.</p>}
    {usando.length > 0 && <details><summary>Liberar aluno</summary><ul>{usando.map((p) => <li key={p.aluno_id}>{nome(p.aluno_id)} <button type="button" className="link" onClick={() => liberar(p.aluno_id)}>Liberar</button></li>)}</ul></details>}
  </>)
}
