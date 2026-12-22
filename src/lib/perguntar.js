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

// Confirmação numa janela da DUCAI, no meio da tela (no lugar do confirm do navegador). Devolve true ou false.
export function confirmar(texto, ok = 'Confirmar', cancelar = 'Cancelar') {
  return new Promise((resolve) => {
    const d = document.createElement('dialog')
    d.className = 'perguntar confirmar'
    d.innerHTML = '<form method="dialog"><p></p><div><button value="nao" class="link" type="submit"></button><button value="ok" type="submit"></button></div></form>'
    d.querySelector('p').textContent = texto
    const [nao, sim] = d.querySelectorAll('button')
    nao.textContent = cancelar
    sim.textContent = ok
    d.addEventListener('close', () => { d.remove(); resolve(d.returnValue === 'ok') })
    document.body.append(d)
    d.showModal()
  })
}
