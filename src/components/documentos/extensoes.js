import { Node, mergeAttributes } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import TextAlign from '@tiptap/extension-text-align'
import { TextStyle, Color } from '@tiptap/extension-text-style'
import Highlight from '@tiptap/extension-highlight'
import { TableKit } from '@tiptap/extension-table'

// Cor só em formato simples: um documento recebido de outra pessoa não consegue carregar nada de fora
export const corSegura = (c) => (/^#[0-9a-f]{3,8}$|^rgba?\([\d\s,.%]+\)$/i.test(c || '') ? c : null)

// Imagem guardada no banco: o texto leva só o código. Endereços de fora não são aceitos.
const Imagem = Node.create({
  name: 'imagem', group: 'block', atom: true, draggable: true,
  addOptions: () => ({ imagens: () => ({}) }),
  addAttributes: () => ({ id: { default: null, parseHTML: (e) => e.dataset.img }, largura: { default: 100, parseHTML: (e) => Number(e.dataset.largura) || 100 }, alt: { default: '' } }),
  parseHTML() { return [{ tag: 'img[data-img]', getAttrs: (e) => (this.options.imagens()[e.dataset.img] ? null : false) }] },
  renderHTML({ node }) {
    const { id, alt } = node.attrs, largura = [25, 50, 100].includes(node.attrs.largura) ? node.attrs.largura : 100, src = this.options.imagens()[id]
    return ['img', { 'data-img': id, 'data-largura': largura, alt: alt || '', class: 'doc-img l' + largura, ...(src ? { src } : {}) }]
  },
})
const Quebra = Node.create({
  name: 'quebra', group: 'block', atom: true,
  parseHTML: () => [{ tag: 'div[data-quebra]' }],
  renderHTML: ({ HTMLAttributes }) => ['div', mergeAttributes(HTMLAttributes, { 'data-quebra': '1', class: 'doc-quebra' })],
})
const comCorSegura = (ext, chave) => ext.extend({ addGlobalAttributes() {
  return (this.parent?.() || []).map((g) => ({ ...g, attributes: Object.fromEntries(Object.entries(g.attributes).map(([k, a]) => [k, k === chave ? { ...a, renderHTML: (x) => (corSegura(x[k]) ? { style: `color: ${x[k]}` } : {}) } : a])) }))
} })
const Destaque = Highlight.extend({ addAttributes: () => ({ color: { default: null, parseHTML: (e) => corSegura(e.dataset.color || e.style.backgroundColor), renderHTML: (x) => (corSegura(x.color) ? { 'data-color': x.color, style: `background-color: ${x.color}; color: inherit` } : {}) } }) })

export const extensoes = (imagens) => [
  StarterKit.configure({ heading: { levels: [1, 2, 3] }, code: false, codeBlock: false, link: { openOnClick: false, defaultProtocol: 'https', protocols: ['http', 'https', 'mailto'] } }),
  TextAlign.configure({ types: ['heading', 'paragraph'] }), TextStyle, comCorSegura(Color, 'color'), Destaque.configure({ multicolor: true }),
  TableKit.configure({ table: { resizable: false } }), Imagem.configure({ imagens }), Quebra,
]
