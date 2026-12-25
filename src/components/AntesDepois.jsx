// Trilha de Retomada no painel do professor: acerto na atividade → acerto na retomada, por aluno e na turma.
// linhas: [{ id, numero, nome, antes: { coluna: [certas, feitas] }, depois: { coluna: [certas, feitas] } }]
const pct = (c, f) => `${Math.round((100 * c) / f)}%`
const par = (a, d) => (d?.[1] ? <>{pct(...a)} → <b>{pct(...d)}</b></> : '—')

export default function AntesDepois({ titulo, colunas, linhas, rotulo = (c) => c }) {
  const usadas = colunas.filter((c) => linhas.some((l) => l.depois[c]?.[1]))
  if (!usadas.length) return null
  const soma = (c, campo) => linhas.filter((l) => l.depois[c]?.[1]).reduce((t, l) => [t[0] + l[campo][c][0], t[1] + l[campo][c][1]], [0, 0])
  return (
    <>
      <h4>{titulo}</h4>
      <div style={{ overflowX: 'auto' }}><table className="cc-tabela"><thead><tr><th>Nº</th><th>Estudante</th>{usadas.map((c) => <th key={c}><small>{rotulo(c)}</small></th>)}</tr></thead>
        <tbody>{linhas.filter((l) => usadas.some((c) => l.depois[c]?.[1])).map((l) => <tr key={l.id}><td>{l.numero}</td><td>{l.nome}</td>{usadas.map((c) => <td key={c}>{par(l.antes[c], l.depois[c])}</td>)}</tr>)}
          <tr><td></td><td><b>Turma</b></td>{usadas.map((c) => <td key={c}>{par(soma(c, 'antes'), soma(c, 'depois'))}</td>)}</tr></tbody></table></div>
    </>)
}
