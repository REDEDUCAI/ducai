// Lista de caixas de seleção com campo "Outro"
export default function Marcar({ itens, valor, onChange, disabled, rotuloOutro = 'Outro' }) {
  const outro = valor.find((v) => v.startsWith(rotuloOutro + ': '))?.slice(rotuloOutro.length + 2) || ''
  const troca = (i) => onChange(valor.includes(i) ? valor.filter((v) => v !== i) : [...valor, i])
  const setOutro = (t) => onChange([...valor.filter((v) => !v.startsWith(rotuloOutro + ': ')), ...(t ? [rotuloOutro + ': ' + t] : [])])
  return (
    <div className="marcar">
      {itens.map((i) => <label key={i}><input type="checkbox" disabled={disabled} checked={valor.includes(i)} onChange={() => troca(i)} /> {i}</label>)}
      <input placeholder={`${rotuloOutro}. Especifique`} disabled={disabled} value={outro} onChange={(e) => setOutro(e.target.value)} />
    </div>
  )
}
