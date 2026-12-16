import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'

// Conta aguardando autorização: prepara o espaço na ESCOLA DEMONSTRAÇÃO
export default function EntrarDemo() {
  const { recarregarPerfil } = useSessao()
  const [erro, setErro] = useState('')
  useEffect(() => {
    supabase.rpc('entrar_demo').then(({ data, error }) => {
      if (error || data !== 'ok') setErro(error?.message || data)
      else recarregarPerfil()
    })
  }, [])
  return (
    <div className="cartao centro">
      <img src="/logo-assinatura.jpg" alt="DUCAI" className="logo-login" />
      <h2>Cadastro recebido</h2>
      {erro ? <p className="aviso">Não foi possível abrir a demonstração: {erro}</p> : <p>Preparando a escola de demonstração para você conhecer a DUCAI...</p>}
      <button onClick={() => supabase.auth.signOut()}>Sair</button>
    </div>
  )
}
