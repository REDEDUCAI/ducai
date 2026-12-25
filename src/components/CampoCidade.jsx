import { useEffect, useId, useState } from 'react'

// Cidade digitada com sugestões (lista longa): só confirma quando o nome bate com uma cidade da lista
const norm = (s) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

export default function CampoCidade({ cidades, valor, onChange, placeholder = 'Digite o nome da cidade', required }) {
  const id = useId()
  const [txt, setTxt] = useState(valor || '')
  useEffect(() => { setTxt(valor || '') }, [valor])
  // Quem digitou antes de a lista chegar também vale
  useEffect(() => { if (!valor && txt && cidades.length) digitar(txt) }, [cidades])
  function digitar(v) {
    setTxt(v)
    const achada = cidades.find((c) => norm(c) === norm(v))
    if (achada) { if (achada !== valor) onChange(achada) } else if (valor) onChange('')
  }
  return (
    <>
      <input list={id} value={txt} onChange={(e) => digitar(e.target.value)} onBlur={() => valor && setTxt(valor)}
        placeholder={cidades.length ? placeholder : 'Carregando...'} autoComplete="off" required={required} />
      <datalist id={id}>{cidades.map((c) => <option key={c} value={c} />)}</datalist>
    </>
  )
}
