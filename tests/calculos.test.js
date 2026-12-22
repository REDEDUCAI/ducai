// Regras de cálculo do diário, com alunos fictícios. Rodar: npm test
import { nivelDaTurma, rotuloAno, SERIES_MEDIO, ETAPAS_EJA } from '../src/lib/ano.js'
import { disciplinasDaTurma } from '../src/lib/matriz.js'
import { readFileSync } from 'node:fs'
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

test('rede estadual: série e etapa viram o nível certo das habilidades', () => {
  assert.equal(nivelDaTurma({ serie: '6º ano', turno: 'Noturno' }), 6)
  assert.equal(nivelDaTurma({ serie: '1ª série', turno: 'Matutino' }), 10)
  assert.equal(nivelDaTurma({ serie: '3ª série', turno: 'Integral' }), 12)
  assert.equal(nivelDaTurma({ serie: '2ª série', turno: 'Noturno' }), 14)
  assert.equal(nivelDaTurma({ serie: '1ª etapa (EJA Profissional)', turno: 'Noturno' }), 21)
  assert.equal(nivelDaTurma({ serie: '8ª etapa (EJA Fundamental)' }), 38)
  assert.equal(rotuloAno(14), '2ª série (noturno)')
})
test('rede estadual: toda disciplina da matriz com lista oficial tem habilidades na série', () => {
  const semLista = ['PV', 'EO', 'EL', 'CD'] // a SEDU não publica lista de habilidades
  const falta = []
  for (const serie of [...SERIES_MEDIO, ...ETAPAS_EJA]) for (const turno of ['Matutino', 'Noturno', 'Integral']) {
    const n = nivelDaTurma({ serie, turno })
    for (const c of disciplinasDaTurma({ serie, turno })) {
      if (semLista.includes(c)) continue
      const l = JSON.parse(readFileSync(new URL(`../public/curriculo/${c}.json`, import.meta.url))).filter((h) => h.a.includes(n))
      assert.equal(new Set(l.map((h) => h.c)).size, l.length, `${c} ${serie}: habilidade repetida`)
      if (!l.length) falta.push(`${c}-${n}`)
    }
  }
  // Aprofundamentos que a SEDU ainda não publicou nessas séries
  assert.ok(falta.every((x) => /^X/.test(x)), falta.join(' '))
})
