// Baixar o documento como Word (.doc em HTML, abre no Microsoft Word e no LibreOffice) ou PDF (impressão do navegador)
const CSS = `@page Section1 { size: 29.7cm 21cm; mso-page-orientation: landscape; margin: 1.5cm; }
div.Section1 { page: Section1; }
body { font-family: Calibri, Arial, sans-serif; font-size: 10pt; }
table { border-collapse: collapse; width: 100%; }
td, th { border: 1px solid #000; padding: 4px 6px; vertical-align: top; text-align: left; font-size: 10pt; }
.faixa { background: #d9d9d9; text-align: center; } .sub th { background: #f2f2f2; }
h1 { text-align: center; font-size: 13pt; } table.pdf-cab { width: auto; margin: 0 auto; } .pdf-cab td { border: none; vertical-align: middle; } .pdf-cab-txt { text-align: center; } .pdf-marca { text-align: center; font-size: 9pt; font-weight: bold; color: #12306b; } .pdf-rodape { font-size: 8pt; color: #555; }
table.aval-tab { border-collapse: separate; } .aval-tab th, .aval-tab td { border: none; } .aval-tab td.n { text-align: center; width: 2em; } .aval-tab td.cx { border: 1px solid #999; padding: 5px 8px; } .aval-tab td.pts { text-align: center; width: 4em; }`

const CSS_PEI = CSS.replace('29.7cm 21cm; mso-page-orientation: landscape', '21cm 29.7cm') + `
.faixa, .faixa-titulo, .pei-rodape { background: #76e3ff; } .faixa { text-align: left; } .faixa-titulo, .pei-rodape { text-align: center; font-weight: bold; } .pei-cab td { border: none; vertical-align: middle; }`

export function baixarWord(nome, pei) {
  const el = document.getElementById('documento-plano')
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><title>${nome}</title><style>${pei ? CSS_PEI : CSS}</style></head><body><div class="Section1">${el.innerHTML}</div></body></html>`
  const url = URL.createObjectURL(new Blob(['﻿', html], { type: 'application/msword' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: nome + '.doc' })
  document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url)
}

export const baixarPdf = () => window.print()

export const nomeArquivo = (d) => `Plano de Ensino - ${d.componentes.nome} - ${d.turmas.nome} - ${d.trimestre}º trimestre ${d.ano_letivo}`.replace(/[\\/:*?"<>|]/g, '-')
