import test from 'node:test'
import assert from 'node:assert/strict'
import { linkAssinar, linkCompromisso, montarIcs } from '../src/lib/agendaGoogle.js'
import { onRequestGet } from '../functions/agenda/[arquivo].js'

const c = { id: 'a1', titulo: 'Reunião; pais, alunos\nBEGIN:VEVENT', inicio: '2027-03-01T10:00:00+00:00', fim: '2027-03-01T11:30:00+00:00', dia_inteiro: false, atualizado_em: '2027-02-01T12:00:00.123+00:00', escola: 'Escola Exemplo', descricao: 'SEGREDO' }
const dia = { ...c, id: 'a2', titulo: 'Avaliação '.repeat(20), dia_inteiro: true, inicio: '2027-02-28T03:00:00+00:00', fim: '2027-03-01T02:59:00+00:00' }

test('agenda: horários em UTC, dia inteiro no fuso de São Paulo e título sem quebrar o arquivo', () => {
  const s = montarIcs([c, dia])
  assert.match(s, /DTSTART:20270301T100000Z\r\nDTEND:20270301T113000Z/)
  assert.match(s, /DTSTART;VALUE=DATE:20270228\r\nDTEND;VALUE=DATE:20270301/)
  assert.ok(s.includes('SUMMARY:Reunião\\; pais\\, alunos BEGIN:VEVENT\r\n'))
  assert.equal(s.split('\r\n').filter((l) => l === 'BEGIN:VEVENT').length, 2)
  assert.ok(!s.includes('SEGREDO'))
  assert.ok(s.split('\r\n').every((l) => Buffer.byteLength(l) <= 75))
  assert.ok(s.replaceAll('\r\n ', '').includes('SUMMARY:' + dia.titulo))
})

test('agenda: links do Google', () => {
  assert.equal(linkAssinar('https://ducai.com.br', 'ff'), 'https://calendar.google.com/calendar/render?cid=webcal%3A%2F%2Fducai.com.br%2Fagenda%2Fff.ics')
  const u = new URL(linkCompromisso(c))
  assert.equal(u.searchParams.get('dates'), '20270301T100000Z/20270301T113000Z')
})

test('agenda: a página pública responde 200, 404 e 503 e recusa código malformado sem consultar o banco', async (t) => {
  const cod = 'a'.repeat(64) + '.ics'
  let chamadas = 0, resposta
  t.mock.method(globalThis, 'fetch', async () => { chamadas++; return resposta })
  assert.equal((await onRequestGet({ params: { arquivo: 'x.ics' } })).status, 404)
  assert.equal(chamadas, 0)
  resposta = Response.json([c]); const r = await onRequestGet({ params: { arquivo: cod } })
  assert.equal(r.status, 200); assert.match(r.headers.get('content-type'), /text\/calendar/); assert.match(await r.text(), /BEGIN:VCALENDAR/)
  resposta = Response.json(null); assert.equal((await onRequestGet({ params: { arquivo: cod } })).status, 404)
  resposta = new Response('', { status: 500 }); assert.equal((await onRequestGet({ params: { arquivo: cod } })).status, 503)
})
