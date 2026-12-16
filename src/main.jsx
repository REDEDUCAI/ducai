import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { SessaoProvider } from './lib/sessao'
import App from './App'
import './estilo.css'

createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <SessaoProvider><App /></SessaoProvider>
  </BrowserRouter>
)

// App instalável (PWA)
if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('/sw.js')
