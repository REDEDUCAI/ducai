import { AlignmentType, BorderStyle, Document, ExternalHyperlink, Footer, HeadingLevel, ImageRun, LevelFormat, Packer, PageBreak, Paragraph, Table, TableCell, TableRow, TextRun, WidthType } from 'docx'
import { nomeArquivo } from './documentos'
import { MISSAO, SLOGAN } from './marca'

// Converte o documento da DUCAI em .docx de verdade (abre no Word, no LibreOffice e no Google Docs)
const ALINHA = { center: AlignmentType.CENTER, right: AlignmentType.RIGHT, justify: AlignmentType.JUSTIFIED }
const TITULO = [HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3]
const hex = (c) => {
  if (/^#[0-9a-f]{6}$/i.test(c || '')) return c.slice(1)
  const m = /^rgba?\((\d+)[,\s]+(\d+)[,\s]+(\d+)/.exec(c || '')
  return m ? m.slice(1, 4).map((x) => Math.min(255, Number(x)).toString(16).padStart(2, '0')).join('') : undefined
}
const LARGURA = 680 // área útil da folha A4 com margem de 1,5 cm, em pixels

export function montarDocx(titulo, json, imagens, tamanhos) {
  let lista = 0
  const trechos = (nos = []) => nos.flatMap((n) => {
    if (n.type === 'hardBreak') return [new TextRun({ break: 1 })]
    if (n.type !== 'text') return []
    const m = Object.fromEntries((n.marks || []).map((x) => [x.type, x.attrs || {}]))
    const t = new TextRun({ text: n.text, bold: !!m.bold, italics: !!m.italic, strike: !!m.strike, underline: m.underline || m.link ? {} : undefined, color: m.link ? '1D5FBF' : hex(m.textStyle?.color), shading: m.highlight ? { type: 'clear', color: 'auto', fill: hex(m.highlight.color) || 'FFF3A3' } : undefined })
    return m.link && /^(https?:|mailto:)/i.test(m.link.href || '') ? [new ExternalHyperlink({ link: m.link.href, children: [t] })] : [t]
  })
  const par = (n, extra = {}) => new Paragraph({ children: trechos(n.content), alignment: ALINHA[n.attrs?.textAlign], spacing: { after: 120 }, ...extra })
  const itens = (n, nivel, instancia) => (n.content || []).flatMap((li) => (li.content || []).flatMap((f, i) => {
    if (f.type === 'bulletList' || f.type === 'orderedList') return itens(f, nivel + 1, ++lista)
    if (f.type !== 'paragraph' || i > 0) return blocos([f], { indent: { left: 720 * (nivel + 1) } })
    const l = Math.min(nivel, 5)
    return [par(f, { spacing: { after: 60 }, ...(n.type === 'orderedList' ? { numbering: { reference: 'num', level: l, instance: instancia } } : { bullet: { level: l } }) })]
  }))
  const blocos = (nos = [], extra = {}) => nos.flatMap((n) => {
    switch (n.type) {
      case 'paragraph': return [par(n, extra)]
      case 'heading': return [par(n, { heading: TITULO[(n.attrs?.level || 1) - 1], spacing: { before: 200, after: 100 } })]
      case 'bulletList': case 'orderedList': return itens(n, 0, ++lista)
      case 'blockquote': return blocos(n.content, { indent: { left: 567 }, border: { left: { style: BorderStyle.SINGLE, size: 12, color: '1A9E9A', space: 8 } } })
      case 'horizontalRule': return [new Paragraph({ children: [], border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: '999999' } } })]
      case 'quebra': return [new Paragraph({ children: [new PageBreak()] })]
      case 'imagem': {
        const dados = imagens[n.attrs?.id], t = tamanhos[n.attrs?.id]
        if (!dados || !t) return []
        const larg = Math.min((LARGURA * (n.attrs.largura || 100)) / 100, n.attrs.largura === 100 ? t[0] : LARGURA), f = Math.min(larg / t[0], 900 / t[1])
        return [new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 120 }, children: [new ImageRun({ type: dados.startsWith('data:image/png') ? 'png' : 'jpg', data: Uint8Array.from(atob(dados.split(',')[1]), (c) => c.charCodeAt(0)), transformation: { width: Math.round(t[0] * f), height: Math.round(t[1] * f) } })] })]
      }
      case 'table': {
        const colunas = Math.max(1, ...(n.content || []).map((l) => (l.content || []).reduce((s, c) => s + (c.attrs?.colspan || 1), 0))), larg = Math.floor(10204 / colunas)
        return [new Table({ width: { size: larg * colunas, type: WidthType.DXA }, columnWidths: Array(colunas).fill(larg), rows: (n.content || []).map((l) => new TableRow({ cantSplit: true, children: (l.content || []).map((c) => new TableCell({ columnSpan: c.attrs?.colspan || 1, rowSpan: c.attrs?.rowspan || 1, width: { size: larg * (c.attrs?.colspan || 1), type: WidthType.DXA }, margins: { top: 60, bottom: 60, left: 100, right: 100 }, shading: c.type === 'tableHeader' ? { type: 'clear', color: 'auto', fill: 'EAF1FB' } : undefined, children: blocos(c.content, { spacing: { after: 0 } }) })) })) }), new Paragraph({ children: [] })]
      }
      default: return blocos(n.content, extra)
    }
  })
  const corpo = blocos(json.content)
  return new Document({
    title: titulo, creator: 'DUCAI',
    styles: { default: { document: { run: { font: 'Calibri', size: 24 } }, heading1: { run: { size: 36, bold: true, color: '12306B' } }, heading2: { run: { size: 30, bold: true, color: '12306B' } }, heading3: { run: { size: 26, bold: true, color: '12306B' } } } },
    numbering: { config: [{ reference: 'num', levels: Array.from({ length: 6 }, (_, level) => ({ level, format: level % 2 ? LevelFormat.LOWER_LETTER : LevelFormat.DECIMAL, text: `%${level + 1}.`, alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 720 * (level + 1), hanging: 360 } } } })) }] },
    sections: [{
      properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 851, bottom: 851, left: 851, right: 851 } } }, // 1,5 cm
      footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'DUCAI', bold: true, size: 14, color: '555555' }), new TextRun({ text: ` · ${SLOGAN} Nossa missão: ${MISSAO} · www.ducai.com.br`, size: 14, color: '555555' })] })] }) },
      children: corpo.length ? corpo : [new Paragraph('')],
    }],
  })
}

export async function baixarDocx(titulo, json, imagens) {
  const tamanhos = {}
  await Promise.all(Object.entries(imagens).map(([id, src]) => new Promise((ok) => { const i = new Image(); i.onload = () => { tamanhos[id] = [i.width, i.height]; ok() }; i.onerror = ok; i.src = src })))
  const url = URL.createObjectURL(await Packer.toBlob(montarDocx(titulo, json, imagens, tamanhos)))
  const a = Object.assign(document.createElement('a'), { href: url, download: nomeArquivo(titulo) + '.docx' })
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000)
}
