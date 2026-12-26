import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { EditorContent, useEditor } from '@tiptap/react'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { useAutoSalvar, StatusSalvo } from '../lib/autosalvar'
import { nomeArquivo, quando, rascunho, reduzirImagem, enviarImagemDoc, carregarImagens } from '../lib/documentos'
import { extensoes } from '../components/documentos/extensoes'
import Barra from '../components/documentos/Barra'
import { Comentarios, Compartilhar, Versoes } from '../components/documentos/Paineis'
import '../components/documentos/documentos.css'

export default function Documento() {
  const { id } = useParams()
  const [vez, setVez] = useState(0)
  const [d, setD] = useState(null)
  const sessao = useMemo(() => crypto.randomUUID(), [id, vez])
  useEffect(() => {
    let vale = true
    setD(null)
    supabase.rpc('abrir_documento', { p_id: id, p_sessao: sessao }).then(async ({ data, error }) => {
      if (data && vale) data.imagens = await carregarImagens(data.imagens)
      if (!vale) return void (data?.edicao?.ok && supabase.rpc('soltar_documento', { p_id: id, p_sessao: sessao }).then(() => {}))
      setD(error || !data ? { erro: error && !/uuid/.test(error.message) ? error.message : 'Documento não encontrado, ou você não tem mais acesso a ele.' } : data)
    })
    return () => { vale = false }
  }, [sessao])
  if (!d) return <p>Abrindo o documento...</p>
  if (d.erro) return <section><p className="aviso">{d.erro}</p><Link className="btn-secundario" to="/documentos">Voltar para Documentos</Link></section>
  return <Folha key={sessao} d={d} sessao={sessao} reabrir={() => setVez((n) => n + 1)} />
}

function Folha({ d, sessao, reabrir }) {
  const nav = useNavigate()
  const { perfil } = useSessao()
  // Texto que ficou só neste navegador (sem internet) volta sozinho, se ninguém mudou o documento depois
  const [local] = useState(() => { const r = rascunho.ler(d.id); return r && r.perfil === perfil.id ? r : null })
  const usaLocal = !!local && d.edicao.ok && local.revisao === d.revisao
  const imagens = useRef(d.imagens)
  const [titulo, setTitulo] = useState(usaLocal ? local.titulo : d.titulo)
  const [podeEditar, setPodeEditar] = useState(d.edicao.ok)
  const [parado, setParado] = useState('') // '' | conflito | pausa
  const [painel, setPainel] = useState('')
  const [compartilhado, setCompartilhado] = useState(d.compartilhado)
  const [msg, setMsg] = useState('')
  const [sobrou, setSobrou] = useState(!!local && !usaLocal)
  const agora = useRef({ titulo: usaLocal ? local.titulo : d.titulo, no: null, revisao: d.revisao, guardar: false, pode: d.edicao.ok, mexeu: Date.now(), ultimo: null })
  const a = agora.current

  const auto = useAutoSalvar(() => (a.ultimo = gravar()), 1200)
  async function gravar() {
    if (!a.pode || !a.no) return
    const conteudo = a.no.toJSON(), guardar = a.guardar
    rascunho.guardar(d.id, { perfil: perfil.id, revisao: a.revisao, titulo: a.titulo, conteudo })
    const { data, error } = await supabase.rpc('salvar_documento', { p_id: d.id, p_sessao: sessao, p_revisao: a.revisao, p_titulo: a.titulo, p_conteudo: conteudo, p_guardar: guardar })
    if (error) {
      if (/CONFLITO/.test(error.message)) { travar('conflito'); return 'aberto em outro lugar' }
      return /fetch|network|load failed/i.test(error.message) ? 'sem internet; o texto está guardado neste navegador' : error.message
    }
    a.revisao = data; if (guardar) a.guardar = false
    rascunho.apagar(d.id)
  }
  const ext = useMemo(() => extensoes(() => imagens.current), [])
  const editor = useEditor({
    extensions: ext, content: usaLocal ? local.conteudo : d.conteudo, editable: d.edicao.ok,
    editorProps: {
      attributes: { 'aria-label': 'Texto do documento', lang: 'pt-BR', spellcheck: 'true' },
      handlePaste: (_, e) => { const f = [...(e.clipboardData?.files || [])].find((x) => x.type.startsWith('image/')); if (!f || e.clipboardData.getData('text/html')) return false; inserirImagem(f); return true },
      handleDrop: (_, e) => { const f = [...(e.dataTransfer?.files || [])].find((x) => x.type.startsWith('image/')); if (!f) return false; e.preventDefault(); inserirImagem(f); return true },
    },
    onCreate: ({ editor: e }) => { a.no = e.state.doc; if (usaLocal) auto.agendar() },
    onUpdate: ({ editor: e }) => { a.no = e.state.doc; a.mexeu = Date.now(); auto.agendar() },
  })
  function travar(motivo) { a.pode = false; setPodeEditar(false); setParado(motivo); editor?.setEditable(false) }
  const soltar = () => supabase.rpc('soltar_documento', { p_id: d.id, p_sessao: sessao }).then(() => {})

  // Mantém a vaga de quem está editando; depois de 5 minutos sem mexer, libera para a outra pessoa
  useEffect(() => {
    if (!podeEditar) return
    const t = setInterval(async () => {
      if (compartilhado && Date.now() - a.mexeu > 300000) { auto.agora(); await a.ultimo; travar('pausa'); return soltar() }
      const { data } = await supabase.rpc('editar_documento', { p_id: d.id, p_sessao: sessao })
      if (data && !data.ok) travar(data.motivo === 'ocupado' ? 'conflito' : 'pausa')
    }, 45000)
    const volta = () => auto.agendar()
    window.addEventListener('online', volta)
    return () => { clearInterval(t); window.removeEventListener('online', volta) }
  }, [podeEditar, compartilhado])
  // Ao sair da tela, termina de salvar e libera a vaga (roda depois do último salvamento automático)
  useEffect(() => () => { if (d.edicao.ok) Promise.resolve(a.ultimo).finally(soltar) }, [])

  async function inserirImagem(f) {
    setMsg('Enviando a imagem...')
    try {
      const dados = await reduzirImagem(f)
      const novo = await enviarImagemDoc(d.id, perfil.id, dados)
      imagens.current = { ...imagens.current, [novo]: dados }
      editorRef.current.chain().focus().insertContent([{ type: 'imagem', attrs: { id: novo, largura: 100 } }, { type: 'paragraph' }]).run(); setMsg('')
    } catch (e) { setMsg('A imagem não foi incluída: ' + e.message) }
  }
  const editorRef = useRef(null); editorRef.current = editor
  async function copiar(conteudo) {
    auto.agora(); await a.ultimo
    const { data, error } = await supabase.rpc('copiar_documento', { p_id: d.id, p_conteudo: conteudo || null })
    if (error) return setMsg('Não foi possível copiar: ' + error.message)
    if (conteudo) rascunho.apagar(d.id)
    nav('/documentos/' + data)
  }
  async function restaurar(v) {
    a.guardar = true; a.titulo = v.titulo; setTitulo(v.titulo)
    editor.commands.setContent(v.conteudo, { emitUpdate: true }); auto.agora(); setPainel(''); setMsg('Versão de ' + quando(v.criado_em) + ' de volta. O texto anterior também ficou guardado.')
  }
  async function word() {
    setMsg('Preparando o arquivo...')
    try { const m = await import('../lib/docx'); await m.baixarDocx(titulo, editor.getJSON(), imagens.current); setMsg('') } catch (e) { setMsg('Não foi possível gerar o arquivo: ' + e.message) }
  }
  function pdf() { const t = document.title; document.title = nomeArquivo(titulo); window.print(); document.title = t }

  const e = d.edicao
  return (
    <section className="doc-tela">
      <div className="doc-topo nao-imprimir">
        <Link className="btn-secundario" to="/documentos">← Documentos</Link>
        <input className="doc-titulo" aria-label="Título do documento" maxLength={160} value={titulo} disabled={!podeEditar} onChange={(x) => { setTitulo(x.target.value); a.titulo = x.target.value; a.mexeu = Date.now(); auto.agendar() }} onFocus={(x) => titulo === 'Documento sem título' && x.target.select()} />
        <StatusSalvo estado={auto.estado} erro={auto.erro} />
      </div>
      <div className="linha doc-acoes nao-imprimir">
        {d.papel === 'dono' && !d.excluido_em && <button onClick={() => setPainel('compartilhar')}>👥 Compartilhar</button>}
        <button className="link" onClick={pdf}>Baixar em PDF</button><button className="link" onClick={word}>Baixar em Word</button>
        <button className="link" onClick={() => copiar()}>Duplicar</button>
        {['dono', 'editar'].includes(d.papel) && <button className="link" onClick={() => setPainel('versoes')}>Versões</button>}
      </div>
      {d.papel !== 'dono' && <p className="dica nao-imprimir">Documento de {d.dono}, compartilhado com você.</p>}
      {msg && <p className="aviso nao-imprimir" role="status">{msg}</p>}
      {e.motivo === 'ocupado' && <p className="doc-faixa nao-imprimir">✍️ <b>{e.quem}</b> está editando agora. Você pode ler; para editar, espere a pessoa terminar. <button onClick={reabrir}>Tentar de novo</button></p>}
      {e.motivo === 'plano' && <p className="doc-faixa nao-imprimir">Editar documentos não faz parte do seu plano. O que você já criou continua guardado: você pode ler e baixar.</p>}
      {e.motivo === 'lixeira' && <p className="doc-faixa nao-imprimir">🗑 Este documento está na lixeira. Para editar, restaure em Documentos.</p>}
      {parado === 'conflito' && <p className="doc-faixa nao-imprimir">⚠️ Este documento foi aberto para edição em outro lugar. Para não misturar os textos, a edição parou aqui. <button onClick={() => copiar(editor.getJSON())}>Guardar este texto em uma cópia</button> <button className="link" onClick={() => { rascunho.apagar(d.id); reabrir() }}>Abrir a versão atual</button></p>}
      {parado === 'pausa' && <p className="doc-faixa nao-imprimir">⏸ A edição foi pausada para outra pessoa poder usar o documento. Está tudo salvo. <button onClick={reabrir}>Continuar editando</button></p>}
      {sobrou && <p className="doc-faixa nao-imprimir">📝 Há um texto deste documento que ficou só neste navegador, sem ser salvo. <button onClick={() => copiar(local.conteudo)}>Recuperar em uma cópia</button> <button className="link" onClick={() => { rascunho.apagar(d.id); setSobrou(false) }}>Descartar</button></p>}
      {editor && podeEditar && <Barra editor={editor} inserirImagem={inserirImagem} />}
      <EditorContent editor={editor} className="doc-folha" />
      {(compartilhado || d.papel !== 'dono') && <Comentarios doc={d} perfil={perfil} />}
      {painel === 'compartilhar' && <Compartilhar doc={{ ...d, titulo }} fechar={() => setPainel('')} mudou={setCompartilhado} />}
      {painel === 'versoes' && <Versoes doc={d} imagens={imagens.current} fechar={() => setPainel('')} restaurar={podeEditar ? restaurar : null} />}
    </section>
  )
}
