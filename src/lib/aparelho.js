// Identificador sorteado deste navegador: prende o código do aluno ao primeiro aparelho na sessão. Não identifica a pessoa.
let memoria
export function aparelho() {
  try { memoria = localStorage.getItem('ducai-aparelho') || memoria } catch {}
  memoria ||= crypto.randomUUID()
  try { localStorage.setItem('ducai-aparelho', memoria) } catch {}
  return memoria
}
