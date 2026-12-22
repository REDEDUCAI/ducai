import { useEffect, useRef, useState } from 'react'

// Tela cheia no projetor. Onde o navegador não permite (iPhone), ocupa a janela toda.
export function useProjecao() {
  const ref = useRef(null)
  const [on, setOn] = useState(false)
  useEffect(() => { const f = () => { if (!document.fullscreenElement) setOn(false) }; document.addEventListener('fullscreenchange', f); return () => document.removeEventListener('fullscreenchange', f) }, [])
  const alternar = async () => {
    if (on) { setOn(false); if (document.fullscreenElement) document.exitFullscreen(); return }
    setOn(true); try { await ref.current.requestFullscreen?.() } catch { /* segue na janela */ }
  }
  return { ref, on, alternar }
}
