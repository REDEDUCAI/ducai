import { test } from 'node:test'
import assert from 'node:assert/strict'
import { itens, itensExpedicao, posicoes, temOutra, MAXIMO } from '../src/lib/retomada.js'
import { habilidadesDe } from '../src/lib/feira.js'
import * as jornal from '../src/lib/jornal.js'
import * as maquina from '../src/lib/maquina.js'
import * as laboratorio from '../src/lib/laboratorio.js'
import { missoesDe, CONTEUDOS } from '../src/lib/expedicao.js'
import { registrosDaFeira } from '../src/lib/aprendizagemJogos.js'

const habs = { feira: habilidadesDe, jornal: jornal.habilidadesDe, maquina: maquina.habilidadesDe, laboratorio: laboratorio.habilidadesDe }
test('retomada: até 5 questões, só do que errou, na mesma habilidade, em todos os anos e trimestres', () => {
  for (const [jogo, h] of Object.entries(habs)) for (const ano of [6, 7, 8, 9]) for (const tri of [1, 2, 3]) {
    const lista = itens(jogo, ano, tri, 's', '0101010000')
    assert.equal(lista.length, MAXIMO)
    for (const m of lista) {
      assert.equal('0101010000'[m.id - 1], '0')
      assert.equal(m.hab.replace('/ES', ''), h(ano, tri)[m.id - 1].replace('/ES', ''))
      if (jogo !== 'feira') assert.ok(m.opcoes.includes(m.ok))
    }
    assert.deepEqual(itens(jogo, ano, tri, 's', '1111111111'), [])
    assert.equal(typeof temOutra(jogo, ano, tri, 0), 'boolean')
  }
  assert.deepEqual(posicoes('feira', 6, 1, '1-11111111'), [])
})
test('retomada da Expedição: mesma habilidade, inclusive no reforço', () => {
  for (const ano of [6, 7, 8, 9]) for (const tri of CONTEUDOS) {
    const s = missoesDe(ano, tri)
    const lista = itensExpedicao(ano, tri, Object.fromEntries(s.map((m) => [m.id, { a: false }])))
    assert.equal(lista.length, Math.min(MAXIMO, s.length))
    for (const m of lista) assert.equal(m.hab, s[m.id - 1].hab)
  }
})
test('retomada entra na Aprendizagem depois do registro da atividade', () => {
  const r = registrosDaFeira([{ id: 'x', jogo: 'feira', ano: 6, tri: 1, criado_em: '2026-12-25', feira_participantes: [{ aluno_id: 'a', feitas: '0111111111', retomada: '1---------' }] }])
  const h = r.filter((x) => x.habilidade === habilidadesDe(6, 1)[0])
  assert.deepEqual(h.map((x) => x.nivel), ['retomar', 'parcial'])
})
