import { useEffect, useMemo, useState } from 'react'
import { EditorContent, useEditor } from '@tiptap/react'
import { supabase } from '../../lib/supabase'
import { PAPEIS, quando } from '../../lib/documentos'
import { extensoes } from './extensoes'

const Janela = ({ titulo, fechar, children }) => (
  <div className="modal nao-imprimir" role="dialog" aria-modal="true" aria-label={titulo} onKeyDown={(e) => e.key === 'Escape' && fechar()}>
    <div className="modal-caixa doc-janela"><div className="modal-barra"><b>{titulo}</b><button onClick={fechar} autoFocus>Fechar</button></div>{children}</div>
  </div>
)

export function Compartilhar({ doc, fechar, mudou }) {
  const [lista, setLista] = useState(null)
  const [email, setEmail] = useState('')
  const [papel, setPapel] = useState('ler')
  const [msg, setMsg] = useState('')
  const carregar = () => supabase.from('documento_acessos').select('email,papel,visto_em').eq('documento_id', doc.id).order('criado_em').then(({ data }) => { setLista(data || []); mudou((data || []).length > 0) })
  useEffect(() => { carregar() }, [])
  const link = `${location.origin}/documentos/${doc.id}`
  async function avisar(para) {
    const { error } = await supabase.functions.invoke('avisar-compartilhamento', { body: { documento_id: doc.id, email: para } })
    if (!error) return ''
    const d = await error.context?.json?.().catch(() => null)
    return d?.erro || 'Tente de novo mais tarde.'
  }
  async function reenviar(para) {
    setMsg('Enviando e-mail...')
    const erro = await avisar(para)
    setMsg(erro ? `O e-mail não foi enviado. ${erro}` : `E-mail enviado para ${para}.`)
  }
  async function incluir(e) {
    e.preventDefault()
    const { error } = await supabase.from('documento_acessos').insert({ documento_id: doc.id, email: email.trim(), papel })
    if (error) return setMsg(error.code === '23505' ? 'Esta pessoa já está na lista.' : 'Não foi possível compartilhar: ' + error.message)
    const para = email.trim().toLowerCase()
    setEmail(''); setMsg('Compartilhado. Enviando e-mail...'); carregar()
    const erro = await avisar(para)
    setMsg(`Compartilhado com ${para}. ${erro ? `O e-mail não foi enviado. ${erro} Você pode copiar o link abaixo e mandar.` : 'Um e-mail de aviso foi enviado.'} O documento já aparece em Documentos para essa pessoa (se ela ainda não tem conta, quando criar com este e-mail).`)
  }
  const mudar = async (x, p) => { const { error } = await supabase.from('documento_acessos').update({ papel: p }).eq('documento_id', doc.id).eq('email', x.email); if (error) setMsg('Erro: ' + error.message); carregar() }
  const tirar = async (x) => { if (!window.confirm(`Tirar o acesso de ${x.email}?`)) return; const { error } = await supabase.from('documento_acessos').delete().eq('documento_id', doc.id).eq('email', x.email); setMsg(error ? 'Erro: ' + error.message : 'Acesso retirado.'); carregar() }
  return (
    <Janela titulo="Compartilhar documento" fechar={fechar}>
      <form className="linha" onSubmit={incluir}>
        <label className="campo doc-email">E-mail do(a) professor(a)<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label className="campo">Pode<select value={papel} onChange={(e) => setPapel(e.target.value)}>{Object.entries(PAPEIS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <button>Compartilhar</button>
      </form>
      <p className="dica">A pessoa abre só este documento. Ela não vê as suas turmas, os seus alunos nem os outros documentos. Se o texto cita estudantes, compartilhe apenas com quem trabalha com eles (LGPD, Lei nº 13.709/2018).</p>
      {msg && <p className="aviso" role="status">{msg}</p>}
      {lista?.length > 0 && <>
        <h3>Quem tem acesso</h3>
        <ul className="doc-pessoas">{lista.map((x) => <li key={x.email}><span><b>{x.email}</b><small>{x.visto_em ? 'Abriu em ' + quando(x.visto_em) : 'Ainda não abriu'}</small></span>
          <select aria-label={'Acesso de ' + x.email} value={x.papel} onChange={(e) => mudar(x, e.target.value)}>{Object.entries(PAPEIS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          <button type="button" className="btn-secundario" onClick={() => reenviar(x.email)}>✉️ Reenviar e-mail</button>
          <button className="link" onClick={() => tirar(x)}>Tirar acesso</button></li>)}</ul>
        <button className="link" onClick={() => navigator.clipboard.writeText(link).then(() => setMsg('Link copiado. Só abre para quem está na lista.'), () => setMsg(link))}>Copiar link</button>
      </>}
    </Janela>
  )
}

function Leitura({ conteudo, imagens }) {
  const ext = useMemo(() => extensoes(() => imagens), [])
  const editor = useEditor({ extensions: ext, content: conteudo, editable: false }, [conteudo])
  return <EditorContent editor={editor} className="doc-folha doc-previa" />
}
export function Versoes({ doc, imagens, fechar, restaurar }) {
  const [lista, setLista] = useState(null)
  const [ver, setVer] = useState(null)
  useEffect(() => { supabase.from('documento_versoes').select('id,criado_em,autor_nome').eq('documento_id', doc.id).order('criado_em', { ascending: false }).then(({ data }) => setLista(data || [])) }, [])
  const abrir = (v) => supabase.from('documento_versoes').select('*').eq('id', v.id).single().then(({ data }) => data && setVer(data))
  return (
    <Janela titulo="Versões anteriores" fechar={fechar}>
      <p className="dica">A DUCAI guarda as 15 últimas versões. Ao voltar para uma delas, o texto de agora também fica guardado.</p>
      {!lista ? <p>Carregando...</p> : !lista.length ? <p>Ainda não há versões anteriores.</p> : <div className="doc-versoes">
        <ul>{lista.map((v) => <li key={v.id}><button className={ver?.id === v.id ? '' : 'link'} onClick={() => abrir(v)}>{quando(v.criado_em)}<small>{v.autor_nome}</small></button></li>)}</ul>
        {ver && <div>{restaurar && <button onClick={() => restaurar(ver)}>Voltar para esta versão</button>}<Leitura conteudo={ver.conteudo} imagens={imagens} /></div>}
      </div>}
    </Janela>
  )
}

export function Comentarios({ doc, perfil }) {
  const [lista, setLista] = useState([])
  const [texto, setTexto] = useState('')
  const [msg, setMsg] = useState('')
  const carregar = () => supabase.from('documento_comentarios').select('*').eq('documento_id', doc.id).order('criado_em').then(({ data }) => setLista(data || []))
  useEffect(() => { carregar() }, [])
  async function enviar(e) {
    e.preventDefault()
    const { error } = await supabase.from('documento_comentarios').insert({ documento_id: doc.id, texto: texto.trim() })
    if (error) return setMsg('Não foi enviado: ' + error.message)
    setTexto(''); setMsg(''); carregar()
  }
  const excluir = async (x) => { if (!window.confirm('Excluir este comentário?')) return; await supabase.from('documento_comentarios').delete().eq('id', x.id); carregar() }
  return (
    <div className="cartao doc-comentarios nao-imprimir">
      <h3>💬 Comentários</h3>
      {!lista.length && <p className="dica">Nenhum comentário.</p>}
      <ul>{lista.map((x) => <li key={x.id}><b>{x.autor_nome}</b> <small>{quando(x.criado_em)}</small><p>{x.texto}</p>{(doc.papel === 'dono' || x.autor_id === perfil.id) && <button className="link" onClick={() => excluir(x)}>Excluir</button>}</li>)}</ul>
      {doc.papel !== 'ler' && <form onSubmit={enviar}><textarea rows={2} maxLength={2000} value={texto} onChange={(e) => setTexto(e.target.value)} aria-label="Novo comentário" placeholder="Escreva um comentário" /><button disabled={!texto.trim()}>Comentar</button></form>}
      {msg && <p className="aviso">{msg}</p>}
    </div>
  )
}
