// Função gratuita do Cloudflare Pages: /agenda/<código secreto>.ics, lida pelo Google Agenda (e por outras agendas).
import { montarIcs } from '../../src/lib/agendaGoogle.js'

// Os mesmos valores públicos de .env.production (a segurança está no banco)
const URL_BANCO = 'https://cocbkbgskgvszsykxeds.supabase.co'
const CHAVE = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNvY2JrYmdza2d2c3pzeWt4ZWRzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTczNzg3NjgsImV4cCI6MjExMjk1NDc2OH0.Dqi7dayVxLpTkIEorctm-tvbSN6pL60_bB3yZqFCVLY'
const nao = (s, t) => new Response(t, { status: s, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } })

export async function onRequestGet({ params }) {
  const codigo = /^([0-9a-f]{64})\.ics$/.exec(params.arquivo)?.[1]
  if (!codigo) return nao(404, 'Agenda não encontrada.')
  const r = await fetch(URL_BANCO + '/rest/v1/rpc/agenda_publica', { method: 'POST', headers: { apikey: CHAVE, Authorization: 'Bearer ' + CHAVE, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_codigo: codigo }) })
  // Falha passageira: 503 faz a agenda tentar de novo depois, sem apagar o que já mostra
  if (!r.ok) return nao(503, 'Tente de novo em alguns minutos.')
  const lista = await r.json()
  if (!lista) return nao(404, 'Agenda não encontrada.')
  return new Response(montarIcs(lista), { headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': 'inline; filename="planner-ducai.ics"', 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex', 'X-Content-Type-Options': 'nosniff' } })
}
