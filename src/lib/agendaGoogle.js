// Planner no Google Agenda: endereço secreto de calendário (iCal), sem senha nem autorização do Google.
// Só saem título, horário e escola. Também usado por functions/agenda/[arquivo].js (Cloudflare Pages).
const utc = (t) => new Date(t).toISOString().replace(/[-:]|\.\d+/g, '')
const diaSP = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(t))
const semTraco = (d) => d.replaceAll('-', '')
const diaSeguinte = (d) => new Date(Date.parse(d + 'T00:00Z') + 86400000).toISOString().slice(0, 10)
const datas = (c) => { const d = diaSP(c.inicio); return c.dia_inteiro ? [semTraco(d), semTraco(diaSeguinte(d))] : [utc(c.inicio), utc(c.fim)] }
const texto = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/\r?\n|\r/g, ' ').replace(/[;,]/g, '\\$&')

// Linhas com no máximo 75 bytes, como pede o formato (RFC 5545), sem partir letras acentuadas
function dobrar(linha) {
  const partes = []
  let atual = '', n = 0
  for (const ch of linha) {
    const b = new TextEncoder().encode(ch).length
    if (n + b > 73) { partes.push(atual); atual = ''; n = 0 }
    atual += ch; n += b
  }
  return [...partes, atual].join('\r\n ')
}

export function montarIcs(compromissos) {
  const l = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//DUCAI//Planner//PT-BR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Planner DUCAI', 'X-WR-TIMEZONE:America/Sao_Paulo']
  for (const c of compromissos) {
    const [i, f] = datas(c), dia = c.dia_inteiro ? ';VALUE=DATE' : ''
    l.push('BEGIN:VEVENT', `UID:${c.id}@ducai.com.br`, `DTSTAMP:${utc(c.atualizado_em)}`, `LAST-MODIFIED:${utc(c.atualizado_em)}`, `DTSTART${dia}:${i}`, `DTEND${dia}:${f}`, `SUMMARY:${texto(c.titulo)}`)
    if (c.escola) l.push(`LOCATION:${texto(c.escola)}`)
    l.push('END:VEVENT')
  }
  return [...l, 'END:VCALENDAR'].map(dobrar).join('\r\n') + '\r\n'
}

export const enderecoAgenda = (origem, codigo) => `${origem}/agenda/${codigo}.ics`
export const linkAssinar = (origem, codigo) => 'https://calendar.google.com/calendar/render?cid=' + encodeURIComponent(enderecoAgenda(origem, codigo).replace(/^https?:/, 'webcal:'))
// Um compromisso só, na hora: abre o Google Agenda com os dados preenchidos
export const linkCompromisso = (c) => 'https://calendar.google.com/calendar/render?' + new URLSearchParams({ action: 'TEMPLATE', text: c.titulo, dates: datas(c).join('/'), ctz: 'America/Sao_Paulo' })
