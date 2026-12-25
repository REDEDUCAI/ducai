// A DUCAI Expedição dentro da Aprendizagem: as respostas das missões e dos jogos de revisão viram registro por habilidade.
// Calculado dos dados que já existem. Jogo não vira nota nem "consistente": 60% ou mais = em desenvolvimento; menos = retomar.
import { missoesDe } from './expedicao.js'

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
    }
  }
  return [...grupos.values()]
}
