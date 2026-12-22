// Celular: nas tabelas com a classe "em-cartoes", copia o título de cada coluna para as células (data-r).
// O src/celular.css usa esse rótulo para mostrar cada linha como um cartão; no computador nada muda.
export function rotular(tabela) {
  const titulos = [...(tabela.tHead?.rows[0]?.cells || [])].map((c) => c.dataset.curto ?? c.textContent.trim())
  for (const corpo of tabela.tBodies) for (const linha of corpo.rows) {
    [...linha.cells].forEach((c, i) => {
      const t = c.colSpan > 1 ? null : titulos[i] ?? null
      const acoes = t === '' || t === 'Ações'
      if (c.hasAttribute('data-acoes') !== acoes) c.toggleAttribute('data-acoes', acoes)
      const r = t === '#' ? 'Nº' : i > 0 && t && !acoes ? t : null
      if (c.getAttribute('data-r') !== r) r === null ? c.removeAttribute('data-r') : c.setAttribute('data-r', r)
    })
  }
}

export function ligarCartoes() {
  let marcado = false
  const passar = () => { marcado = false; document.querySelectorAll('table.em-cartoes').forEach(rotular) }
  new MutationObserver(() => { if (!marcado) { marcado = true; requestAnimationFrame(passar) } }).observe(document.body, { childList: true, subtree: true })
}
