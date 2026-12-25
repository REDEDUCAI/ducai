import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import TermosUso from './TermosUso'

// Retaguarda: aviso geral, questões a revisar, registro de ações e texto dos Termos de Uso
const dia = (v) => new Date(v.length === 10 ? v + 'T12:00' : v).toLocaleDateString('pt-BR')
const Msg = ({ m }) => m ? <p className="aviso">{m}</p> : null

export function AvisosGerais() {
  const [redes, setRedes] = useState([])
  const [lista, setLista] = useState([])
  const [f, setF] = useState({ texto: '', rede_id: '', ate: '' })
  const [msg, setMsg] = useState('')
  const ler = () => supabase.from('avisos_gerais').select('*, redes(nome)').order('criado_em', { ascending: false }).then(({ data }) => setLista(data || []))
  useEffect(() => { ler(); supabase.from('redes').select('id,nome').order('nome').then(({ data }) => setRedes(data || [])) }, [])
  async function publicar(e) {
    e.preventDefault()
    if (!window.confirm('Publicar o aviso? Ele aparece no topo da plataforma até a data escolhida.')) return
    const { error } = await supabase.from('avisos_gerais').insert({ ...f, rede_id: f.rede_id || null })
    setMsg(error ? 'Erro: ' + error.message : 'Aviso publicado.'); if (!error) { setF({ ...f, texto: '' }); ler() }
  }
  async function apagar(a) {
    if (!window.confirm('Retirar este aviso?')) return
    const { error } = await supabase.from('avisos_gerais').delete().eq('id', a.id)
    setMsg(error ? 'Erro: ' + error.message : 'Aviso retirado.'); ler()
  }
  return (
    <section>
      <div className="topo-pagina"><h2>Aviso geral</h2></div>
      <form className="cartao" onSubmit={publicar}>
        <label className="campo">Texto<textarea required minLength={3} maxLength={500} rows={3} value={f.texto} onChange={(e) => setF({ ...f, texto: e.target.value })} /></label>
        <div className="linha">
          <label className="campo">Para<select value={f.rede_id} onChange={(e) => setF({ ...f, rede_id: e.target.value })}><option value="">Todos os usuários</option>{redes.map((r) => <option key={r.id} value={r.id}>{r.nome}</option>)}</select></label>
          <label className="campo">Mostrar até<input type="date" required value={f.ate} onChange={(e) => setF({ ...f, ate: e.target.value })} /></label>
        </div>
        <button>Publicar aviso</button>
      </form>
      <Msg m={msg} />
      {lista.map((a) => <div key={a.id} className="cartao"><p>{a.texto}</p><p className="dica">{a.redes?.nome || 'Todos'} · até {dia(a.ate)} <button className="link" onClick={() => apagar(a)}>Retirar</button></p></div>)}
    </section>
  )
}

export function RevisarQuestoes() {
  const { perfil } = useSessao()
  const [lista, setLista] = useState(null)
  const [total, setTotal] = useState(0)
  const [msg, setMsg] = useState('')
  const ler = () => supabase.from('questoes').select('id,enunciado,alternativas,correta,formato,habilidade,ano,fonte,componentes(nome)', { count: 'exact' }).eq('situacao', 'rascunho').order('criado_em').limit(20)
    .then(({ data, count, error }) => { setLista(data || []); setTotal(count || 0); if (error) setMsg('Erro: ' + error.message) })
  useEffect(() => { ler() }, [])
  async function aprovar(q) {
    const { error } = await supabase.from('questoes').update({ situacao: 'aprovada', aprovada_por: perfil.id }).eq('id', q.id)
    setMsg(error ? 'Erro: ' + error.message : 'Questão aprovada.'); ler()
  }
  if (!lista) return <p>Carregando...</p>
  return (
    <section>
      <div className="topo-pagina"><h2>Questões para revisar</h2><p className="dica">{total} em rascunho{total > lista.length ? `; mostrando ${lista.length} por vez` : ''}. Para corrigir o texto, use o Banco de questões na área da escola.</p></div>
      <Msg m={msg} />
      {lista.map((q) => <div key={q.id} className="cartao">
        <p className="dica">{q.componentes?.nome} · {q.ano}º ano · {q.habilidade}{q.fonte ? ' · ' + q.fonte : ''}</p>
        <p>{q.enunciado}</p>
        {q.formato !== 'aberta' && <ol type="a">{(q.alternativas || []).map((a, i) => <li key={i}>{i === q.correta ? <b>{a} ✓</b> : a}</li>)}</ol>}
        <button onClick={() => aprovar(q)}>✓ Aprovar</button>
      </div>)}
      {!lista.length && <p className="dica">Nenhuma questão aguardando revisão.</p>}
    </section>
  )
}

export function RegistroAcoes() {
  const [lista, setLista] = useState(null)
  const [msg, setMsg] = useState('')
  useEffect(() => { supabase.rpc('acoes_admin').then(({ data, error }) => { setLista(data || []); if (error) setMsg('Erro: ' + error.message) }) }, [])
  if (!lista) return <p>Carregando...</p>
  return (
    <section>
      <div className="topo-pagina"><h2>Registro de ações</h2><p className="dica">As 100 ações mais recentes da administração sobre contas e pagamentos.</p></div>
      <Msg m={msg} />
      {lista.length ? <table className="em-cartoes"><thead><tr><th>Quando</th><th>Quem</th><th>Conta</th><th>Ação</th></tr></thead>
        <tbody>{lista.map((a, i) => <tr key={i}><td>{new Date(a.em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</td><td>{a.quem}</td><td>{a.alvo || '—'}</td><td>{a.acao}</td></tr>)}</tbody></table>
        : <p className="dica">Nenhuma ação registrada.</p>}
    </section>
  )
}

export function EditarTermos() {
  const [texto, setTexto] = useState(null)
  const [salvo, setSalvo] = useState(false)
  const [msg, setMsg] = useState('')
  useEffect(() => { supabase.from('textos').select('conteudo').eq('chave', 'termos').maybeSingle().then(({ data }) => { setSalvo(!!data); setTexto(data?.conteudo ?? null) }) }, [])
  // Sem texto salvo, o editor começa com o que está publicado no site
  const copiar = (el) => {
    if (!el || texto !== null) return
    setTexto([...el.querySelectorAll('h2, p, li')].map((n) => (n.tagName === 'H2' ? '## ' : n.tagName === 'LI' ? '- ' : '') + n.textContent.trim()).filter((l) => !/^Versão de /.test(l)).join('\n'))
  }
  async function salvar() {
    if (!window.confirm('Publicar este texto como Termos de Uso? Mudanças de preço ou de limites precisam ser avisadas por e-mail com 30 dias de antecedência.')) return
    const { error } = await supabase.from('textos').upsert({ chave: 'termos', conteudo: texto, atualizado_em: new Date().toISOString() })
    setMsg(error ? 'Erro: ' + error.message : 'Termos publicados.'); if (!error) setSalvo(true)
  }
  async function voltar() {
    if (!window.confirm('Descartar o texto editado e voltar ao texto original do site?')) return
    const { error } = await supabase.from('textos').delete().eq('chave', 'termos')
    if (error) return setMsg('Erro: ' + error.message)
    location.reload()
  }
  return (
    <section>
      <div className="topo-pagina"><h2>Termos de Uso</h2><p className="dica">Uma linha por parágrafo. Comece com "## " para título e "- " para item de lista. A data da versão é a da publicação. <a href="/termos" target="_blank" rel="noreferrer">Ver a página publicada</a></p></div>
      <textarea rows={24} style={{ width: '100%' }} value={texto || ''} onChange={(e) => setTexto(e.target.value)} aria-label="Texto dos Termos de Uso" />
      <div className="linha"><button onClick={salvar} disabled={!texto?.trim()}>Publicar texto</button>{salvo && <button className="link" onClick={voltar}>Voltar ao texto original</button>}</div>
      <Msg m={msg} />
      {texto === null && <div ref={copiar} hidden><TermosUso /></div>}
    </section>
  )
}
