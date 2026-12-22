import { useRef } from 'react'
import { useEditorState } from '@tiptap/react'
import { perguntar } from '../../lib/perguntar'

const CORES = [['#1f2933', 'Preto'], ['#c0392b', 'Vermelho'], ['#1d5fbf', 'Azul'], ['#2e7d4f', 'Verde'], ['#b45f06', 'Laranja'], ['#6a1b9a', 'Roxo']]
const FUNDOS = [['#fff3a3', 'Amarelo'], ['#c9f0d3', 'Verde'], ['#cfe5ff', 'Azul'], ['#ffd6d6', 'Rosa']]

function Cores({ rotulo, icone, cores, escolher, limpar }) {
  const ref = useRef(null)
  const usar = (f) => { f(); ref.current.open = false }
  return (
    <details className="doc-cores" ref={ref}>
      <summary title={rotulo} aria-label={rotulo}>{icone}</summary>
      <div>{cores.map(([c, n]) => <button key={c} type="button" title={n} aria-label={`${rotulo}: ${n}`} style={{ background: c }} onClick={() => usar(() => escolher(c))} />)}<button type="button" className="link" onClick={() => usar(limpar)}>Tirar</button></div>
    </details>
  )
}

export default function Barra({ editor, inserirImagem }) {
  const arq = useRef(null)
  const s = useEditorState({ editor, selector: ({ editor: e }) => ({
    negrito: e.isActive('bold'), italico: e.isActive('italic'), sub: e.isActive('underline'), lista: e.isActive('bulletList'), num: e.isActive('orderedList'), cit: e.isActive('blockquote'), link: e.isActive('link'), tabela: e.isActive('table'), imagem: e.isActive('imagem'),
    larg: e.getAttributes('imagem').largura, tit: [1, 2, 3].find((n) => e.isActive('heading', { level: n })) || 0, al: ['center', 'right', 'justify'].find((a) => e.isActive({ textAlign: a })) || 'left', des: e.can().undo(), ref: e.can().redo() }) })
  const c = () => editor.chain().focus()
  const B = ({ on, faz, nome, children, ...p }) => <button type="button" className={'doc-b' + (on ? ' on' : '')} aria-pressed={on} title={nome} aria-label={nome} onMouseDown={(e) => e.preventDefault()} onClick={faz} {...p}>{children}</button>
  async function link() {
    if (s.link) return c().extendMarkRange('link').unsetLink().run()
    const u = await perguntar('Endereço do link:', 'https://')
    if (!u || u === 'https://') return
    const href = /^(https?:|mailto:)/i.test(u) ? u : 'https://' + u
    if (editor.state.selection.empty) c().insertContent({ type: 'text', text: u, marks: [{ type: 'link', attrs: { href } }] }).run()
    else c().setLink({ href }).run()
  }
  return (
    <div className="doc-barra nao-imprimir" role="toolbar" aria-label="Formatação do texto">
      <B faz={() => c().undo().run()} nome="Desfazer" disabled={!s.des}>↶</B><B faz={() => c().redo().run()} nome="Refazer" disabled={!s.ref}>↷</B>
      <select aria-label="Tipo do texto" value={s.tit} onChange={(e) => { const n = Number(e.target.value); n ? c().setHeading({ level: n }).run() : c().setParagraph().run() }}><option value={0}>Texto</option><option value={1}>Título 1</option><option value={2}>Título 2</option><option value={3}>Título 3</option></select>
      <B on={s.negrito} faz={() => c().toggleBold().run()} nome="Negrito"><b>N</b></B><B on={s.italico} faz={() => c().toggleItalic().run()} nome="Itálico"><i>I</i></B><B on={s.sub} faz={() => c().toggleUnderline().run()} nome="Sublinhado"><u>S</u></B>
      <Cores rotulo="Cor do texto" icone={<span style={{ borderBottom: '3px solid #c0392b' }}>A</span>} cores={CORES} escolher={(x) => c().setColor(x).run()} limpar={() => c().unsetColor().run()} />
      <Cores rotulo="Destaque" icone={<span style={{ background: '#fff3a3', padding: '0 .2rem' }}>A</span>} cores={FUNDOS} escolher={(x) => c().setHighlight({ color: x }).run()} limpar={() => c().unsetHighlight().run()} />
      <select aria-label="Alinhamento" value={s.al} onChange={(e) => c().setTextAlign(e.target.value).run()}><option value="left">À esquerda</option><option value="center">Centralizado</option><option value="right">À direita</option><option value="justify">Justificado</option></select>
      <B on={s.lista} faz={() => c().toggleBulletList().run()} nome="Lista">• Lista</B><B on={s.num} faz={() => c().toggleOrderedList().run()} nome="Lista numerada">1. Lista</B>
      <B on={s.cit} faz={() => c().toggleBlockquote().run()} nome="Citação">❝</B><B on={s.link} faz={link} nome={s.link ? 'Tirar o link' : 'Link'}>🔗</B>
      <B faz={() => arq.current.click()} nome="Inserir imagem">🖼 Imagem</B><input ref={arq} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files[0]; e.target.value = ''; if (f) inserirImagem(f) }} />
      {!s.tabela && <B faz={() => c().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()} nome="Inserir tabela">▦ Tabela</B>}
      <B faz={() => c().insertContent([{ type: 'quebra' }, { type: 'paragraph' }]).run()} nome="Quebra de página">⤓ Nova página</B>
      {s.tabela && <span className="doc-extra">Tabela: <B faz={() => c().addRowAfter().run()} nome="Incluir linha">+ linha</B><B faz={() => c().addColumnAfter().run()} nome="Incluir coluna">+ coluna</B><B faz={() => c().deleteRow().run()} nome="Excluir linha">− linha</B><B faz={() => c().deleteColumn().run()} nome="Excluir coluna">− coluna</B><B faz={() => c().deleteTable().run()} nome="Excluir tabela">Excluir tabela</B></span>}
      {s.imagem && <span className="doc-extra">Imagem: {[[25, 'Pequena'], [50, 'Média'], [100, 'Grande']].map(([l, n]) => <B key={l} on={s.larg === l} faz={() => c().updateAttributes('imagem', { largura: l }).run()} nome={'Imagem ' + n.toLowerCase()}>{n}</B>)}<B faz={() => c().deleteSelection().run()} nome="Excluir imagem">Excluir imagem</B></span>}
    </div>
  )
}
