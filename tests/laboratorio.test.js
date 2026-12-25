import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { EXPERIENCIAS } from '../src/lib/laboratorioExperiencias.js'
import { experienciasDe, resultado } from '../src/lib/laboratorio.js'
import { registrosDaFeira } from '../src/lib/aprendizagemJogos.js'

const curriculo = JSON.parse(fs.readFileSync(new URL('../public/curriculo/CI.json', import.meta.url)))
const chaves = [6, 7, 8, 9].flatMap((a) => [1, 2, 3].map((t) => [a, t]))

test('Laboratório: 10 experiências por trimestre, todas as habilidades e descritores do currículo', () => {
  for (const [ano, tri] of chaves) {
    const lista = EXPERIENCIAS[`${ano}-${tri}`]
    assert.equal(lista.length, 10)
    for (const p of lista) {
      const [h, d] = p, c = curriculo.filter((x) => x.c === h && x.a.includes(ano) && x.tri.includes(tri))
      assert.ok(c.length, `${ano}-${tri} ${h}`)
      if (d) assert.ok(c.some((x) => new RegExp(`\\b${d}(?!\\d)`).test(x.d)), `${ano}-${tri} ${h} ${d}`)
      assert.equal(p.length, 9, p[3])
      assert.equal(new Set(p.slice(4, 8)).size, 4, p[3])
    }
    for (const x of curriculo.filter((x) => x.a.includes(ano) && x.tri.includes(tri))) assert.ok(lista.some((p) => p[0] === x.c), `falta ${x.c}`)
  }
})

test('Laboratório: o tamanho da alternativa não entrega a resposta', () => {
  const todas = Object.values(EXPERIENCIAS).flat(), ruins = []
  let maior = 0, menor = 0
  for (const p of todas) {
    const c = p[4].length, e = p.slice(5, 8).map((x) => x.length)
    if (c > Math.max(...e)) { maior++; if (c > Math.max(...e) + 4) ruins.push(`${p[0]} +${c - Math.max(...e)} ${p[4]}`) }
    if (c < Math.min(...e)) { menor++; if (c < Math.min(...e) - 6) ruins.push(`${p[0]} -${Math.min(...e) - c} ${p[4]}`) }
  }
  assert.deepEqual(ruins, [])
  assert.ok(maior / todas.length < 0.3 && menor / todas.length < 0.3, `maior ${maior}, menor ${menor}`)
})

test('Laboratório: ordem sorteada por aluno; entra na Aprendizagem', () => {
  assert.deepEqual(experienciasDe(6, 1, 'a'), experienciasDe(6, 1, 'a'))
  assert.notDeepEqual(experienciasDe(6, 1, 'a'), experienciasDe(6, 1, 'b'))
  assert.deepEqual(resultado(6, 1, '10--------').habilidades['EF06CI01/ES'], { certas: 1, feitas: 2 })
  const r = registrosDaFeira([{ id: 's', jogo: 'laboratorio', ano: 6, tri: 1, criado_em: '2027-03-01', feira_participantes: [{ aluno_id: 'a', feitas: '11--------' }] }])
  assert.equal(r[0].habilidade, 'EF06CI01/ES'); assert.match(r[0].texto, /^Laboratório de Ciências/)
})
