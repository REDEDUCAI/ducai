// A DUCAI Expedição dentro da Aprendizagem: as respostas das missões e dos jogos de revisão viram registro por habilidade.
// Calculado dos dados que já existem. Jogo não vira nota nem "consistente": 60% ou mais = em desenvolvimento; menos = retomar.
import { missoesDe } from './expedicao.js'
import { resultado as resultadoFeira } from './feira.js'
import { resultado as resultadoJornal } from './jornal.js'
import { resultado as resultadoMaquina } from './maquina.js'
import { resultado as resultadoLaboratorio } from './laboratorio.js'
import { resultado as resultadoMuseu } from './museu.js'
import { brasil, roteiro, tipos } from './galerias.js'
import { passeio } from './passeio.js'

const codigo = (ano, h) => (h.startsWith('EF') ? h : `EF0${ano}${h}`)

export function registrosDaExpedicao(sessoes = []) {
  const grupos = new Map()
  for (const s of sessoes) {
    const lista = missoesDe(s.ano, s.tri, s.parte)
    for (const p of s.expedicao_participantes || []) {
      const data = (p.visto_em || p.entrou_em || s.criado_em).slice(0, 10)
      const somar = (origem, contas) => {
        for (const [h, [certas, total]] of Object.entries(contas)) {
          if (!total) continue
          const nivel = certas / total >= 0.6 ? 'parcial' : 'retomar'
          const chave = [s.id, origem, h, nivel].join('|')
          const g = grupos.get(chave) || { id: 'jogo|' + chave, habilidade: h, data, nivel, alunos: [],
            texto: `DUCAI Expedição, ${origem}: ${nivel === 'parcial' ? '60% ou mais' : 'menos de 60%'} de acerto` }
          g.alunos.push(p.aluno_id); if (data > g.data) g.data = data
          grupos.set(chave, g)
        }
      }
      const missoes = {}
      for (const m of lista) {
        const r = p.missoes?.[m.id]; if (!r) continue
        const x = (missoes[codigo(s.ano, m.hab)] ||= [0, 0]); if (r.a) x[0]++; x[1]++
      }
      somar('missões', missoes)
      const revisao = {}
      for (const [k, v] of Object.entries(p.extras || {})) if (k.startsWith('rev')) for (const [h, [c, t]] of Object.entries(v.hab || {})) {
        const x = (revisao[h] ||= [0, 0]); x[0] += c; x[1] += t
      }
      somar('revisão', revisao)
      const retomada = {}
      for (const m of lista) {
        const a = p.extras?.retomada?.[m.id]; if (a === undefined) continue
        const x = (retomada[codigo(s.ano, m.hab)] ||= [0, 0]); if (a) x[0]++; x[1]++
      }
      somar('retomada', retomada)
    }
  }
  return depoisDaRetomada(grupos)
}
// A Aprendizagem vale o registro mais recente: no mesmo dia, a retomada vem depois da atividade
const depoisDaRetomada = (grupos) => [...grupos.values()].sort((a, b) => a.id.includes('|retomada|') - b.id.includes('|retomada|'))

export function registrosDaFeira(sessoes = []) {
  const grupos = new Map()
  for (const s of sessoes) for (const p of s.feira_participantes || []) {
    const data = (p.visto_em || p.entrou_em || s.criado_em).slice(0, 10)
    // Redação do Jornal Máquina do Tempo e Laboratório de Ciências usam as mesmas tabelas da Feira
    const [nome, calcular] = { jornal: ['Redação do Jornal', resultadoJornal], maquina: ['Máquina do Tempo', resultadoMaquina], laboratorio: ['Laboratório de Ciências', resultadoLaboratorio], museu: ['Museu Virtual', resultadoMuseu], brasil: ['Museu Brasileiro', brasil.resultado], roteiro: ['Roteiro Cultural do ES', roteiro.resultado], tipos: ['Tipos de Arte', tipos.resultado], passeio: ['Passeio Capixaba', passeio.resultado] }[s.jogo] || ['Feira da Cidade']
    for (const [registro, retomada] of [[p.feitas, false], [p.retomada || '', true]]) {
      if (!/[01]/.test(registro)) continue
      const feitas = Object.fromEntries([...registro].map((c, i) => [i + 1, c === '-' ? null : { a: c === '1' }]))
      for (const [h, r] of Object.entries(calcular ? calcular(s.ano, s.tri, registro).habilidades : resultadoFeira(s.ano, s.tri, feitas))) {
        if (!r.feitas) continue
        const nivel = r.certas / r.feitas >= 0.6 ? 'parcial' : 'retomar'
        const chave = [s.id, retomada ? 'retomada' : 'atividade', h, nivel].join('|')
        const g = grupos.get(chave) || { id: 'jogo|feira|' + chave, habilidade: h, data, nivel, alunos: [],
          texto: `${nome}${retomada ? ', retomada' : ''}: ${nivel === 'parcial' ? '60% ou mais' : 'menos de 60%'} de acerto` }
        g.alunos.push(p.aluno_id); if (data > g.data) g.data = data
        grupos.set(chave, g)
      }
    }
  }
  return depoisDaRetomada(grupos)
}
