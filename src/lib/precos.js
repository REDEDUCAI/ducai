import { useEffect, useState } from 'react'
import { supabase } from './supabase'

// Preços da Conta Pessoal: os do banco (editáveis na retaguarda) ou, sem resposta, os padrão
export const PRECOS_PADRAO = { 'pago/mes': 9.70, 'pago/tri': 27.65, 'pago/ano': 104.76, 'premium/mes': 19.70, 'premium/tri': 56.15, 'premium/ano': 212.76 }
export const reais = (v) => 'R$ ' + Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export function usePrecos() {
  const [p, setP] = useState(PRECOS_PADRAO)
  useEffect(() => { supabase.rpc('precos_publicos').then(({ data }) => { if (data) setP({ ...PRECOS_PADRAO, ...data }) }) }, [])
  return p
}
