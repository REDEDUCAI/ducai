import { useEffect, useState } from 'react'
import { supabase } from './supabase'

// Preços da Conta Pessoal: os do banco (editáveis na retaguarda) ou, sem resposta, os padrão
export const PRECOS_PADRAO = { 'pago/mes': 19.70, 'pago/tri': 56.15, 'pago/ano': 212.76, 'premium/mes': 29.70, 'premium/tri': 84.65, 'premium/ano': 320.76 }
export const reais = (v) => 'R$ ' + Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
// meus: preços da pessoa logada (com o desconto do programa de que participa)
export function usePrecos(meus) {
  const [p, setP] = useState(PRECOS_PADRAO)
  useEffect(() => { supabase.rpc(meus ? 'meus_precos' : 'precos_publicos').then(({ data }) => { if (data) setP({ ...PRECOS_PADRAO, ...data }) }) }, [])
  return p
}
