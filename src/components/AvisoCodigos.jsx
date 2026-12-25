import { supabase } from '../lib/supabase'

// Avisos ao professor: código tentado em outro aparelho e um mesmo aparelho usado por mais de um aluno
export default function AvisoCodigos({ tipo, sessao, parts, alunos, depois }) {
  const nome = (id) => alunos.find((a) => a.id === id)?.nome || 'Estudante'
  const bloqueados = parts.filter((p) => p.bloqueios > 0)
  const porAparelho = Object.values(parts.reduce((g, p) => { if (p.aparelho) (g[p.aparelho] ||= []).push(nome(p.aluno_id)); return g }, {})).filter((l) => l.length > 1)
  const usando = parts.filter((p) => p.aparelho)
  async function liberar(aluno) {
    const { error } = await supabase.rpc('liberar_aparelho', { p_tipo: tipo, p_sessao: sessao, p_aluno: aluno })
    if (error) return window.alert('Não foi possível liberar: ' + error.message)
    depois()
  }
  return (<>
    {bloqueados.map((p) => <p key={p.aluno_id} className="aviso" role="status">⚠️ O código de {nome(p.aluno_id)} foi tentado em outro aparelho.</p>)}
    {porAparelho.map((l) => <p key={l.join()} className="aviso" role="status">⚠️ Mesmo aparelho usado por: {l.join(', ')}. Confira se cada um respondeu o próprio.</p>)}
    {usando.length > 0 && <details><summary>Liberar troca de aparelho</summary><ul>{usando.map((p) => <li key={p.aluno_id}>{nome(p.aluno_id)} <button type="button" className="link" onClick={() => liberar(p.aluno_id)}>Liberar</button></li>)}</ul></details>}
  </>)
}
