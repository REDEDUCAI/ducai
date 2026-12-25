import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { ANOS, PLANO, TOTAL, acertou, descritoresDe, missoesDe } from '../src/lib/feira.js'
import { registrosDaFeira } from '../src/lib/aprendizagemJogos.js'

const curriculo = JSON.parse(fs.readFileSync(new URL('../public/curriculo/MA.json', import.meta.url)))

test('Feira: 10 missões por trimestre, com habilidades do currículo naquele ano e trimestre', () => {
  for (const ano of ANOS) for (const tri of [1, 2, 3]) {
    assert.equal(PLANO[`${ano}-${tri}`].length, TOTAL)
    for (const [h] of PLANO[`${ano}-${tri}`]) assert.ok(curriculo.some((c) => c.c === h && c.a.includes(ano) && (!c.tri.length || c.tri.includes(tri))), `${ano}-${tri} ${h}`)
  }
})

test('Feira: toda questão sorteada tem resposta válida e sem alternativas repetidas', () => {
  for (const ano of ANOS) for (const tri of [1, 2, 3]) for (let s = 0; s < 300; s++) for (const m of missoesDe(ano, tri, 's' + s)) {
    assert.doesNotMatch(JSON.stringify(m), /undefined|NaN|\[object/)
    if (m.tipo === 'o') assert.ok(m.opcoes.includes(m.ok) && new Set(m.opcoes).size === m.opcoes.length && m.opcoes.length >= 3, `${m.texto} ${m.opcoes}`)
    else assert.ok(Number.isFinite(m.ok) && acertou(m, String(m.ok).replace('.', ',')), m.texto)
    if (m.tipo === 't') assert.ok(m.ok > 0 && Math.abs(m.ok * 20 - Math.round(m.ok * 20)) < 1e-6, m.texto)
  }
})

test('Feira: mesma semente, mesma questão; semente diferente, outros números', () => {
  assert.deepEqual(missoesDe(6, 1, 'a'), missoesDe(6, 1, 'a'))
  assert.notDeepEqual(missoesDe(6, 1, 'a'), missoesDe(6, 1, 'b'))
})

test('Feira: respostas viram registro por habilidade e descritor', () => {
  const r = registrosDaFeira([{ id: 's', ano: 6, tri: 1, criado_em: '2027-03-01', feira_participantes: [{ aluno_id: 'a', feitas: '10--------' }] }])
  assert.deepEqual(r.map((x) => [x.habilidade, x.nivel]), [['EF06MA02/ES', 'parcial'], ['EF06MA03', 'retomar']])
  assert.ok(descritoresDe(curriculo, 8, 'EF08MA04/ES').includes('D038_M'))
})
