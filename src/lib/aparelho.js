// Identificador sorteado deste navegador: o mesmo código não fica em uso em dois aparelhos ao mesmo tempo. Não identifica a pessoa.
import { supabase } from './supabase'
import { confirmar } from './perguntar'
let memoria
export function aparelho() {
  try { memoria = localStorage.getItem('ducai-aparelho') || memoria } catch {}
  memoria ||= crypto.randomUUID()
  try { localStorage.setItem('ducai-aparelho', memoria) } catch {}
  return memoria
}

// Aparelho da escola: libera o código, apaga o que ficou deste aluno na aba e recarrega a tela de entrada
export async function sairDaAtividade(tipo, token, chaves, semEnvio) {
  const aviso = semEnvio ? 'Sem conexão: há respostas não enviadas. Sair mesmo assim?' : 'Sair desta atividade e deixar a tela livre para o próximo aluno?'
  if (!(await confirmar(aviso, 'Sair', 'Voltar'))) return
  await supabase.rpc('sair_atividade', { p_tipo: tipo, p_token: token })
  for (const k of chaves) try { sessionStorage.removeItem(k); if (!semEnvio) localStorage.removeItem(k) } catch {}
  location.replace(location.pathname)
}
