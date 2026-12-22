// Regras de cálculo do diário, com alunos fictícios. Rodar: npm test
import test from 'node:test'
import assert from 'node:assert/strict'
import { calcularFrequencia, notaEfetiva, notaTrimestreAluno, situacaoFinal, notaAnualFinal, reprovadosPorNota } from '../src/lib/calculos.js'
import { idade, faltaParaEnviar, paraCopiar } from '../src/lib/pei.js'

const av = (id, trimestre, valor, nota, extra = {}) => ({ id, trimestre, valor, componente_id: 'MA', notas_lancamentos: [{ aluno_id: 'a', nota }], notas_paralela: [], ...extra })

test('frequência: faltas, faltas externas e exercícios domiciliares', () => {
  const aulas = [{ data: '2027-02-03', aulas: 2, diario_faltas: [{ aluno_id: 'a', faltas: 2 }] }, { data: '2027-02-04', aulas: 2, diario_faltas: [{ aluno_id: 'b', faltas: 1 }] }]
  const at = [{ aluno_id: 'b', tipo: 'exercicios_domiciliares', inicio: '2027-02-01', fim: '2027-02-10' }, { aluno_id: 'a', tipo: 'atestado_medico', inicio: '2027-02-01', fim: '2027-02-10' }]
  const r = calcularFrequencia(aulas, [{ id: 'a' }, { id: 'b' }, { id: 'c' }], at, [{ aluno_id: 'c', faltas: 1 }])
  assert.equal(r.a.pct, 50) // atestado médico justifica, mas a falta conta
  assert.equal(r.b.pct, 100) // exercícios domiciliares compensam
  assert.equal(r.c.pct, 75)
  assert.equal(calcularFrequencia([], [{ id: 'a' }], []).a.pct, null)
})

test('paralela: vale a maior e nunca diminui; "sem paralela" ignora', () => {
  const p = (nota) => ({ notas_paralela: [{ aluno_id: 'a', nota }] })
  assert.equal(notaEfetiva(av(1, 1, 10, 5, p(9)), 'a'), 9)
  assert.equal(notaEfetiva(av(1, 1, 10, 5, p(2)), 'a'), 5)
  assert.equal(notaEfetiva(av(1, 1, 10, 5, { ...p(9), sem_paralela: true }), 'a'), 5)
})

test('nota do trimestre: soma com paralela, nota inicial e recuperação', () => {
  const d = { avs: [av(1, 1, 15, 6), av(2, 1, 15, 6)], rec: [], ini: [] }
  assert.equal(notaTrimestreAluno(d, 'a', 1), 12)
  assert.equal(notaTrimestreAluno({ ...d, rec: [{ aluno_id: 'a', trimestre: 1, nota: 18 }] }, 'a', 1), 18)
  assert.equal(notaTrimestreAluno({ ...d, rec: [{ aluno_id: 'a', trimestre: 1, nota: 3 }] }, 'a', 1), 12)
  assert.equal(notaTrimestreAluno({ ...d, ini: [{ aluno_id: 'a', trimestre: 1, nota: 5 }] }, 'a', 1), 17)
  assert.equal(notaTrimestreAluno(d, 'a', 2), null)
})

test('situação final: aprovação, frequência, recuperação final e NOA', () => {
  const s = (x) => situacaoFinal({ completo: true, fr: 90, total: 50, recf: null, noa: null, ...x })
  assert.equal(s({ total: 60 }), 'Aprovado')
  assert.equal(s({ total: 90, fr: 74.9 }), 'Reprovado por frequência')
  assert.equal(s({}), 'Recuperação final')
  assert.equal(s({ recf: 60 }), 'Aprovado após recuperação final')
  assert.equal(s({ recf: 40 }), 'Reprovado')
  assert.equal(s({ recf: 40, noa: 60 }), 'Aprovado após NOA')
  assert.equal(s({ recf: 40, noa: 59 }), 'Reprovado')
  assert.equal(situacaoFinal({ completo: false, total: 30, fr: 100 }), 'Cursando')
  assert.equal(notaAnualFinal({ total: 50, recf: 40, noa: 30 }), 50)
})

test('NOA: conta as disciplinas abaixo de 60 no ano', () => {
  const ano = (c, n) => [1, 2, 3].map((t) => ({ ...av(c + t, t, 40, n), componente_id: c }))
  const d = { avs: [...ano('MA', 10), ...ano('LP', 25)], rec: [], ini: [], rf: [] }
  assert.equal(reprovadosPorNota(d, 'a'), 1)
  assert.equal(reprovadosPorNota({ ...d, rf: [{ aluno_id: 'a', componente_id: 'MA', nota: 60 }] }, 'a'), 0)
})

test('PEI: idade, seções que faltam para enviar e cópia para o 2º semestre', () => {
  assert.equal(idade('2014-06-10', new Date(2027, 5, 9)), 12)
  assert.equal(idade('2014-06-10', new Date(2027, 5, 10)), 13)
  const d = { potencialidades: 'x', barreiras: 'x', objetivos: ' ', habilidades: [{ c: 'EF06MA01', t: 't' }], metodologias: 'x', avaliacao_acessivel: '', data_elaboracao: '2027-02-15', avaliacao_periodo: 'y' }
  assert.deepEqual(faltaParaEnviar(d), ['11. Medidas de acessibilidade avaliativa'])
  assert.deepEqual(Object.keys(paraCopiar(d)).sort(), ['barreiras', 'habilidades', 'metodologias', 'objetivos', 'potencialidades'])
})
