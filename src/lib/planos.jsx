import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import { useSessao } from './sessao'
import { modoDe } from './modo'

// Planos (Grátis, Básico e Premium) e marca das redes. Enquanto os limites estiverem desligados, limite_plano devolve sempre nulo.
// A regra de quem é Conta Pessoal ou rede está no banco (limite_plano).
const cache = {}
export function useLiberado(recurso) {
  const { perfil } = useSessao()
  const k = perfil.id + modoDe(perfil) + recurso
  const [ok, setOk] = useState(cache[k])
  useEffect(() => {
    if (cache[k] !== undefined) return setOk(cache[k])
    // Na dúvida (sem resposta), libera: a trava de verdade está no banco
    supabase.rpc('limite_plano', { p_recurso: recurso }).then(({ data }) => { cache[k] = data !== 0; setOk(cache[k]) })
  }, [k])
  return ok !== false
}

export function SoPlano({ recurso, children }) {
  return useLiberado(recurso) ? children : <p className="aviso">Este recurso não faz parte do seu plano. O que você já criou continua guardado.</p>
}
