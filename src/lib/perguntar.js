// Pergunta um texto numa janela da própria DUCAI (no lugar do prompt do navegador).
// Devolve o texto digitado, ou null se a pessoa cancelar.
export function perguntar(rotulo, valor = '') {
  return new Promise((resolve) => {
    const d = document.createElement('dialog')
    d.className = 'perguntar'
    d.innerHTML = '<form method="dialog"><label><span></span><input type="text" /></label><div><button value="nao" formnovalidate class="link" type="submit">Cancelar</button><button value="ok" type="submit">Confirmar</button></div></form>'
    d.querySelector('span').textContent = rotulo
    const campo = d.querySelector('input')
    campo.value = valor
    // Enter no campo confirma (sem isso, acionaria o primeiro botão, que é Cancelar)
    campo.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); d.close('ok') } })
    d.addEventListener('close', () => { d.remove(); resolve(d.returnValue === 'ok' ? campo.value : null) })
    document.body.append(d)
    d.showModal()
    campo.select()
  })
}
