import { Component, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'

if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
window.scrollTo(0, 0)
import { SessaoProvider } from './lib/sessao'
import App from './App'
import { ligarCartoes } from './lib/cartoes'
import './estilo.css'
import './celular.css'
import './links.css'

// Mostra o erro na tela em vez de deixar a página em branco
class Falha extends Component {
  state = { erro: null }
  static getDerivedStateFromError(erro) { return { erro } }
  render() {
    if (!this.state.erro) return this.props.children
    return <div style={{ padding: '2rem', fontFamily: 'sans-serif' }}><h2>Algo deu errado nesta tela.</h2><pre id="erro-app" style={{ whiteSpace: 'pre-wrap' }}>{String(this.state.erro?.stack || this.state.erro)}</pre><a href="/">Voltar ao início</a></div>
  }
}

ligarCartoes()
createRoot(document.getElementById('root')).render(
  <Falha><BrowserRouter>
    <SessaoProvider><Suspense fallback={<p className="centro">Carregando...</p>}><App /></Suspense></SessaoProvider>
  </BrowserRouter></Falha>
)

// Depois de abrir uma tela com sucesso, permite nova recarga automática em atualizações futuras
window.addEventListener('load', () => setTimeout(() => sessionStorage.removeItem('ducai-recarga'), 10000))

// App instalável (PWA)
if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('/sw.js')
