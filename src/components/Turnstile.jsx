import { useEffect, useRef } from 'react'

// Cloudflare Turnstile (gratuito): verificação "não sou robô" sem quebra-cabeça
const CHAVE = import.meta.env.VITE_TURNSTILE_SITE_KEY
export const temCaptcha = !!CHAVE
export default function Turnstile({ onToken, reinicio }) {
  const ref = useRef(null)
  useEffect(() => {
    if (!CHAVE) return
    let id
    const montar = () => { if (ref.current && window.turnstile) id = window.turnstile.render(ref.current, { sitekey: CHAVE, language: 'pt-br', callback: onToken, 'expired-callback': () => onToken(''), 'error-callback': () => onToken('') }) }
    if (window.turnstile) montar()
    else if (!document.getElementById('cf-turnstile')) {
      const s = document.createElement('script'); s.id = 'cf-turnstile'; s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; s.async = true; s.onload = montar; document.head.appendChild(s)
    } else document.getElementById('cf-turnstile').addEventListener('load', montar)
    return () => { if (id !== undefined && window.turnstile) window.turnstile.remove(id) }
  }, [reinicio])
  return CHAVE ? <div ref={ref} className="captcha" /> : null
}
