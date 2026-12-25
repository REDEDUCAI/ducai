import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { VIAGENS } from '../src/lib/maquinaViagens.js'
import { viagensDe, resultado } from '../src/lib/maquina.js'
import { registrosDaFeira } from '../src/lib/aprendizagemJogos.js'

const curriculo = JSON.parse(fs.readFileSync(new URL('../public/curriculo/HI.json', import.meta.url)))
const chaves = [6, 7, 8, 9].flatMap((a) => [1, 2, 3].map((t) => [a, t]))

test('Máquina: 10 viagens por trimestre, habilidade e descritor tirados do currículo', () => {
  for (const [ano, tri] of chaves) {
    assert.equal(VIAGENS[`${ano}-${tri}`].length, 10)
    for (const p of VIAGENS[`${ano}-${tri}`]) {
      const [h, d] = p, c = curriculo.filter((x) => x.c === h + '/ES' && x.a.includes(ano) && x.tri.includes(tri))
      assert.ok(c.length, `${ano}-${tri} ${h}`)
      if (d) assert.ok(c.some((x) => new RegExp(`\\b${d}\\b`).test(x.d)), `${ano}-${tri} ${h} D${d}`)
      assert.equal(p.length, 9, p[3])
      assert.equal(new Set(p.slice(4, 8)).size, 4, p[3])
    }
  }
})

test('Máquina: o tamanho da alternativa não entrega a resposta', () => {
  const todas = Object.values(VIAGENS).flat(), ruins = []
  let maior = 0, menor = 0
  for (const p of todas) {
    const c = p[4].length, e = p.slice(5, 8).map((x) => x.length)
    if (c > Math.max(...e)) { maior++; if (c > Math.max(...e) + 4) ruins.push(`${p[0]} +${c - Math.max(...e)} ${p[4]}`) }
    if (c < Math.min(...e)) { menor++; if (c < Math.min(...e) - 6) ruins.push(`${p[0]} -${Math.min(...e) - c} ${p[4]}`) }
  }
  assert.deepEqual(ruins, [])
  assert.ok(maior / todas.length < 0.3 && menor / todas.length < 0.3, `maior ${maior}, menor ${menor}`)
})

test('Máquina: ordem sorteada por aluno; o registro segue a posição da viagem', () => {
  assert.deepEqual(viagensDe(6, 1, 'a'), viagensDe(6, 1, 'a'))
  assert.notDeepEqual(viagensDe(6, 1, 'a'), viagensDe(6, 1, 'b'))
  const posicoes = new Set()
  for (let s = 0; s < 50; s++) for (const m of viagensDe(6, 1, 's' + s)) posicoes.add(m.opcoes.indexOf(m.ok))
  assert.equal(posicoes.size, 4)
  assert.deepEqual(resultado(6, 1, '10--------').habilidades['EF06HI01/ES'], { certas: 1, feitas: 2 })
  const r = registrosDaFeira([{ id: 's', jogo: 'maquina', ano: 6, tri: 1, criado_em: '2027-03-01', feira_participantes: [{ aluno_id: 'a', feitas: '10--------' }] }])
  assert.deepEqual(r.map((x) => [x.habilidade, x.nivel]), [['EF06HI01/ES', 'retomar']])
  assert.match(r[0].texto, /Máquina do Tempo/)
})
