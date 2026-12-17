import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from './supabase'

const Ctx = createContext(null)

// Pendências do usuário: cadastros (admin), planos para aprovar (supervisor/admin) e planos devolvidos (professor)
export function PendenciasProvider({ perfil, children }) {
  const [p, setP] = useState({ cadastros: [], paraAprovar: [], devolvidos: [], ocorrencias: [], total: 0 })
  const admin = perfil.papel === 'admin'
  const gestor = admin || perfil.papel === 'pedagogo'
  async function recarregar() {
    const [c, a, d, o] = await Promise.all([
      admin ? supabase.from('perfis').select('id,nome,email,funcao_solicitada,escola_solicitada,modo_trabalho').eq('papel', 'pendente').order('criado_em') : { data: [] },
      gestor ? supabase.from('planos_trimestrais').select('id,trimestre,turmas_ids,enviado_em,observacao_pedagogo,componentes(nome),perfis!professor_id(nome),turmas(nome,pedagogo_id)').eq('status', 'enviado').order('enviado_em') : { data: [] },
      supabase.from('planos_trimestrais').select('id,trimestre,devolvido_em,observacao_pedagogo,componentes(nome),turmas(nome)').eq('status', 'devolvido').eq('professor_id', perfil.id),
      gestor ? supabase.from('registros_conduta').select('id,turmas(escola_id)').eq('tipo', 'ocorrencia').in('gravidade', ['grave', 'gravissima']).is('ciente_em', null) : { data: [] },
    ])
    const paraAprovar = (a.data || []).filter((x) => admin || x.turmas?.pedagogo_id === perfil.id)
    const n = { cadastros: c.data || [], paraAprovar, devolvidos: d.data || [], ocorrencias: (o.data || []).filter((x) => admin || x.turmas?.escola_id === perfil.escola_id) }
    setP({ ...n, total: n.cadastros.length + n.paraAprovar.length + n.devolvidos.length + n.ocorrencias.length })
  }
  useEffect(() => { recarregar(); const t = setInterval(recarregar, 120000); return () => clearInterval(t) }, [perfil.id])
  return <Ctx.Provider value={{ ...p, recarregar }}>{children}</Ctx.Provider>
}
export const usePendencias = () => useContext(Ctx)
