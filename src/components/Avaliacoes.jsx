import { TIPOS_AVALIACAO, PONTOS_TRIMESTRE, MAX_AVALIACOES, MIN_AVALIACOES, corte } from '../lib/modelo'

export const somaPontos = (l) => l.reduce((s, a) => s + (Number(a.pontos) || 0), 0)

// Valida as avaliações; devolve lista de problemas (vazia = ok)
export function problemasAvaliacoes(lista, trimestre, periodo) {
  const total = PONTOS_TRIMESTRE[trimestre]
  const p = []
  const preenchidas = lista.filter((a) => a.tipo)
  if (preenchidas.length < MIN_AVALIACOES) p.push(`Cadastre pelo menos ${MIN_AVALIACOES} avaliações no trimestre.`)
  if (somaPontos(preenchidas) > total) p.push(`A soma dos pontos passa de ${total}.`)
  preenchidas.forEach((a, i) => {
    if (!a.nome?.trim()) p.push(`Linha ${i + 1}: informe o nome da avaliação.`)
    if (!(Number(a.pontos) > 0)) p.push(`Linha ${i + 1}: informe a pontuação.`)
    if (!a.data) p.push(`Linha ${i + 1}: informe a data prevista.`)
    else if (periodo && (a.data < periodo.inicio || a.data > periodo.fim)) p.push(`Linha ${i + 1}: a data está fora do ${trimestre}º trimestre.`)
  })
  return p
}

export default function Avaliacoes({ lista, onChange, trimestre, periodo, disabled }) {
  const total = PONTOS_TRIMESTRE[trimestre]
  const linhas = [...lista, ...Array(Math.max(0, MAX_AVALIACOES - lista.length)).fill(null)].slice(0, MAX_AVALIACOES).map((a) => a || { tipo: '', nome: '', pontos: '', data: '' })
  const usados = somaPontos(lista.filter((a) => a.tipo))
  const muda = (i, k, v) => {
    const nova = linhas.map((a, j) => (j === i && !a.fixa ? { ...a, [k]: v } : a))
    if (k === 'pontos') {
      const outros = somaPontos(nova.filter((a, j) => j !== i && a.tipo))
      nova[i].pontos = v === '' ? '' : Math.max(0, Math.min(Number(v), total - outros))
    }
    onChange(nova.filter((a) => a.tipo || a.nome || a.pontos || a.data))
  }
  return (
    <div>
      <table className="aval em-cartoes">
        <thead><tr><th>#</th><th>Tipo de avaliação</th><th>Nome da avaliação</th><th>Pontos</th><th>Data prevista</th></tr></thead>
        <tbody>
          {linhas.map((a, i) => (
            <tr key={i}>
              <td>{i + 1}{a.fixa && <div className="selo-escola" title="Definida pelo pedagogo ao iniciar o trimestre">escola</div>}</td>
              <td><select value={a.tipo} disabled={disabled || a.fixa} onChange={(e) => muda(i, 'tipo', e.target.value)}>
                <option value="">—</option>{TIPOS_AVALIACAO.map((t) => <option key={t}>{t}</option>)}
              </select></td>
              <td><input value={a.nome} disabled={disabled || a.fixa || !a.tipo} placeholder="Ex.: Prova 1" onChange={(e) => muda(i, 'nome', e.target.value)} /></td>
              <td><input type="number" min="0" step="0.5" className="num" value={a.pontos} disabled={disabled || a.fixa || !a.tipo} onChange={(e) => muda(i, 'pontos', e.target.value)} /></td>
              <td><input type="date" value={a.data} min={periodo?.inicio} max={periodo?.fim} disabled={disabled || a.fixa || !a.tipo} onChange={(e) => muda(i, 'data', e.target.value)} /></td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className={usados > total ? 'aviso' : 'dica'}>
        Pontos distribuídos: <b>{usados}</b> de {total} · restam {Math.max(0, total - usados)} · média para aprovação: {(total * corte()).toLocaleString('pt-BR', { minimumFractionDigits: 1 })} pontos (60%) · mínimo de {MIN_AVALIACOES} avaliações.
      </p>
    </div>
  )
}
