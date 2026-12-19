import { useEffect, useRef, useState } from 'react'

// Salvamento automático: agenda o salvamento logo após a digitação (sem botão "Salvar").
// salvar() devolve false (ou um texto de erro) quando não salvou.
export function useAutoSalvar(salvar, atraso = 900) {
  const fn = useRef(salvar)
  fn.current = salvar
  const timer = useRef(null)
  const fila = useRef(Promise.resolve())
  const [estado, setEstado] = useState('')
  const [erro, setErro] = useState('')
  const rodar = () => {
    timer.current = null
    const f = fn.current
    setEstado('salvando')
    fila.current = fila.current.then(async () => {
      try {
        const r = await f()
        if (r === false || typeof r === 'string') { setEstado('erro'); setErro(typeof r === 'string' ? r : '') } else { setEstado('salvo'); setErro('') }
      } catch (e) { setEstado('erro'); setErro(e.message) }
    })
  }
  const agendar = () => { setEstado('pendente'); clearTimeout(timer.current); timer.current = setTimeout(rodar, atraso) }
  const agora = () => { if (timer.current) { clearTimeout(timer.current); rodar() } }
  useEffect(() => {
    const aviso = (e) => { if (timer.current) { e.preventDefault(); e.returnValue = '' } }
    window.addEventListener('beforeunload', aviso)
    return () => { window.removeEventListener('beforeunload', aviso); if (timer.current) { clearTimeout(timer.current); timer.current = null; fn.current() } }
  }, [])
  return { agendar, agora, estado, erro }
}

export function StatusSalvo({ estado, erro }) {
  if (!estado) return null
  const t = { pendente: 'Digitando…', salvando: 'Salvando…', salvo: '✓ Salvo automaticamente', erro: '⚠️ Não salvo' + (erro ? ': ' + erro : '') }[estado]
  return <small className={'status-salvo ' + estado}>{t}</small>
}

// Campo de texto que salva sozinho
export function CampoAuto({ valor, salvar, rows = 2, ...props }) {
  const [v, setV] = useState(valor || '')
  const s = useAutoSalvar(() => salvar(v))
  useEffect(() => { if (!s.estado || s.estado === 'salvo') setV(valor || '') }, [valor])
  return (
    <>
      <textarea rows={rows} value={v} onChange={(e) => { setV(e.target.value); s.agendar() }} onBlur={s.agora} {...props} />
      <StatusSalvo estado={s.estado} erro={s.erro} />
    </>
  )
}
