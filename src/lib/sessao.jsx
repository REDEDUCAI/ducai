import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from './supabase'

const Ctx = createContext(null)

export function SessaoProvider({ children }) {
  const [sessao, setSessao] = useState(undefined)
  const [perfil, setPerfil] = useState(null)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSessao(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSessao(s))
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!sessao) { setPerfil(null); return }
    supabase.from('perfis').select('*, escolas!escola_id(nome, rede_id, redes(nome,municipio,logo))').eq('id', sessao.user.id).single()
      .then(({ data, error }) => setPerfil(error ? { erro: error.message } : data))
  }, [sessao])

  return <Ctx.Provider value={{ sessao, perfil }}>{children}</Ctx.Provider>
}

export const useSessao = () => useContext(Ctx)
