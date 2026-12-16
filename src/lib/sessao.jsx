import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from './supabase'

const Ctx = createContext(null)

export function SessaoProvider({ children }) {
  const [sessao, setSessao] = useState(undefined)
  const [perfil, setPerfil] = useState(null)
  const [recuperacao, setRecuperacao] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSessao(data.session))
    const { data } = supabase.auth.onAuthStateChange((e, s) => { if (e === 'PASSWORD_RECOVERY') setRecuperacao(true); setSessao(s) })
    return () => data.subscription.unsubscribe()
  }, [])

  const carregarPerfil = () => sessao && supabase.from('perfis').select('*, escolas!escola_id(nome, municipio, rede_id, modo, redes(nome,municipio,logo,tipo)), ativa:escolas!escola_ativa_id(id, nome, municipio, uf, rede_id, demo, redes(nome,municipio,tipo))').eq('id', sessao.user.id).single()
      .then(({ data, error }) => setPerfil(error ? { erro: error.message } : data))
  useEffect(() => { if (!sessao) setPerfil(null); else carregarPerfil() }, [sessao])

  return <Ctx.Provider value={{ sessao, perfil, recarregarPerfil: carregarPerfil, recuperacao, fimRecuperacao: () => setRecuperacao(false) }}>{children}</Ctx.Provider>
}

export const useSessao = () => useContext(Ctx)
