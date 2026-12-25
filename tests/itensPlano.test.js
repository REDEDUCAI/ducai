import test from 'node:test'
import assert from 'node:assert/strict'
import { itensPlano } from '../src/lib/itensPlano.js'

const l = (recurso, gratis, pago, premium, quantidade = false, nome = recurso) => ({ recurso, nome, gratis, pago, premium, quantidade })
const linhas = [l('escolas', 2, 5, null, true), l('turmas', 5, 15, null, true), l('provas_turma_trimestre', 2, null, null, true),
  l('sala_atividades', 1, 10, null, true), l('boletim', 0, null, null, false, 'Boletim em PDF'), l('mapa', 0, 0, null, false, 'Mapa')]

test('cartões seguem a tabela de planos', () => {
  assert.deepEqual(itensPlano(linhas, 'gratis'), ['Até 2 escolas e 5 turmas ativas', '2 provas por turma em cada trimestre',
    'Correção das provas pelo celular', 'Plano trimestral e semanal', 'Frequência, conteúdos e notas', '1 atividade salva na DUCAI Sala'])
  assert.deepEqual(itensPlano(linhas, 'pago'), ['Até 5 escolas e 15 turmas ativas', 'Provas sem limite', 'Boletim em PDF', '10 atividades salvas na DUCAI Sala'])
  assert.deepEqual(itensPlano(linhas, 'premium'), ['Escolas, turmas e atividades sem limite', 'Mapa'])
})
