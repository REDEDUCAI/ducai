import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import { useSessao } from './sessao'
import { modoDe } from './modo'

// Planos da Conta Pessoal. Enquanto os limites estiverem desligados, limite_plano devolve sempre nulo (sem limite).
// Só vale na Conta Pessoal: a escola e a rede nunca têm limite.
const cache = {}
export function useLiberado(recurso) {
  const { perfil } = useSessao()
  const pessoal = modoDe(perfil) === 'autonomo'
  const k = perfil.id + recurso
  const [ok, setOk] = useState(pessoal ? cache[k] : true)
  useEffect(() => {
    if (!pessoal || cache[k] !== undefined) return
    // Na dúvida (sem resposta), libera: a trava de verdade está no banco
    supabase.rpc('limite_plano', { p_recurso: recurso }).then(({ data }) => { cache[k] = data !== 0; setOk(cache[k]) })
  }, [k])
  return ok !== false
}

export function SoPlano({ recurso, children }) {
  return useLiberado(recurso) ? children : <p className="aviso">Este recurso não faz parte do seu plano. O que você já criou continua guardado.</p>
}
