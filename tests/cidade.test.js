import test from 'node:test'
import assert from 'node:assert/strict'
import { MISSOES, PLACAS, LIXO, embaralhar, pontuar } from '../src/lib/cidade.js'

test('nível 1 vale no máximo 1000', () => {
  const m = Object.fromEntries(MISSOES.map((x) => [x.id, { a: true, d: false }]))
  assert.equal(pontuar(m, PLACAS.map((_, i) => i + 1), LIXO.map((_, i) => i + 1)).total, 1000)
  assert.equal(pontuar(m, [1, 1, 99], []).exp, 20)
  assert.equal(MISSOES.length, 10)
  for (const x of MISSOES) assert.ok(x.opcoes[x.ok] && x.fonte && x.porque)
})

test('5 níveis: 10 missões, 10 placas, respostas válidas e nada sobreposto', async () => {
  const { NIVEIS } = await import('../src/lib/cidadeNiveis.js')
  assert.deepEqual(Object.keys(NIVEIS), ['1', '2', '3', '4', '5'])
  for (const n of Object.values(NIVEIS)) {
    assert.equal(n.missoes.length, 10); assert.equal(n.placas.length, 10)
    n.missoes.forEach((m, i) => {
      assert.equal(m.id, i + 1); assert.equal(m.opcoes.length, 3); assert.ok(m.opcoes[m.ok] && m.porque && m.fonte && m.dica)
      const outros = [...n.missoes.filter((o) => o !== m).map((o) => [o.x, o.z]), ...n.placas]
      assert.ok(outros.every(([x, z]) => Math.hypot(x - m.x, z - m.z) >= 1.4), `${n.nome}: ${m.nome} sobreposta`)
    })
  }
})

test('alternativas não entregam a resposta: tamanho parecido e ordem sorteada', async () => {
  const { NIVEIS } = await import('../src/lib/cidadeNiveis.js')
  const todas = Object.values(NIVEIS).flatMap((n) => n.missoes)
  let longa = 0, curta = 0
  for (const m of todas) {
    const t = m.opcoes.map((o) => o.length), certa = t[m.ok], outras = t.filter((_, i) => i !== m.ok)
    assert.ok(Math.max(...t) - Math.min(...t) <= 10, `${m.nome}: tamanhos ${t}`)
    if (certa > Math.max(...outras)) longa++
    if (certa < Math.min(...outras)) curta++
    const e = embaralhar(m, () => 0)
    assert.equal(e.opcoes[e.ok], m.opcoes[m.ok])
  }
  assert.ok(longa <= 17 && curta <= 17, `certa mais longa ${longa}, mais curta ${curta}`)
})

test('missões com distância suficiente para não abrir a errada', async () => {
  const { NIVEIS } = await import('../src/lib/cidadeNiveis.js')
  for (const n of Object.values(NIVEIS)) for (const a of n.missoes) for (const b of n.missoes) if (a.id < b.id) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= 6.5, `${n.nome}: ${a.id} e ${b.id}`)
})
