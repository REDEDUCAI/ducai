import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { ANO_LETIVO } from '../lib/ano'

// ===== Assinatura eletrônica simples do diário (Lei 14.063/2020, art. 4º, I) =====
export default function AssinaturaDiario({ turma, comp, tri, professor }) {
  const [a, setA] = useState(undefined)
  const [cod, setCod] = useState('')
  const [msg, setMsg] = useState('')
  const ler = () => {
    supabase.from('diario_assinaturas').select('codigo,assinado_em,perfis(nome)').eq('turma_id', turma).eq('componente_id', comp).eq('ano_letivo', ANO_LETIVO).eq('trimestre', tri).maybeSingle().then(({ data }) => setA(data))
    supabase.rpc('diario_codigo', { p_turma: turma, p_comp: comp, p_ano: ANO_LETIVO, p_tri: tri }).then(({ data }) => setCod(data || ''))
  }
  useEffect(() => { if (turma && comp && tri) ler() }, [turma, comp, tri])
  async function assinar() {
    if (!confirm(`Assinar o diário do ${tri}º trimestre? A assinatura registra seu nome, a data e um código do conteúdo do diário (aulas, faltas e notas).`)) return
    const { error } = await supabase.rpc('assinar_diario', { p_turma: turma, p_comp: comp, p_ano: ANO_LETIVO, p_tri: tri })
    setMsg(error ? 'Erro: ' + error.message : 'Diário assinado.'); ler()
  }
  if (a === undefined || !tri) return null
  const alterado = a && cod && a.codigo !== cod
  return (
    <div className={'cartao ' + (a && !alterado ? 'b-verde' : '')}>
      <b>✍️ Assinatura do diário · {tri}º trimestre</b>{' '}
      {a ? <span>Assinado por {a.perfis?.nome} em {new Date(a.assinado_em).toLocaleString('pt-BR')} · código {a.codigo}{alterado && <b className="aviso"> · o diário mudou depois da assinatura (código atual {cod}); assine de novo.</b>}</span> : <span className="dica">Ainda não assinado.</span>}
      {professor && (!a || alterado) && <button className="link" onClick={assinar}>Assinar diário</button>}
      {msg && <p className={msg.startsWith('Erro') ? 'aviso' : 'ok'}>{msg}</p>}
    </div>
  )
}
