import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { rotuloAno } from '../lib/ano'
import { baixarFoto } from '../lib/foto'
import { SLOGAN, MISSAO } from '../lib/marca'

// Biblioteca de materiais: o que os professores compartilharam (migration 0344), comum a todas as contas
const TIPOS = { atividade: 'Atividade da DUCAI Sala', semanal: 'Plano de aula', trimestral: 'Plano trimestral' }
const CAMPOS = { objetivos: 'Objetivos', conteudos: 'Conteúdos', metodologia: 'Metodologia', atividades: 'Atividades', recursos: 'Recursos', avaliacao: 'Avaliação' }
const SELOS = { cocriador: 'CoCriador', tester: 'Tester', fundador: 'Fundador' }
const dia = (v) => new Date(v).toLocaleDateString('pt-BR')
const anoDe = (n) => (n ? rotuloAno(n) : 'Sem ano ou série')

function Autor({ a, data }) {
  const [foto, setFoto] = useState(a.foto)
  useEffect(() => {
    let url, vivo = true
    if (a.tem_foto) baixarFoto(a.id).then((b) => { if (b && vivo) { url = URL.createObjectURL(b); setFoto(url) } }).catch(() => {})
    return () => { vivo = false; if (url) URL.revokeObjectURL(url) }
  }, [a.id])
  return (
    <div className="bib-autor">
      {foto ? <img className="bib-foto" src={foto} alt="" /> : <span className="bib-foto" aria-hidden="true">{a.nome.slice(0, 1).toUpperCase()}</span>}
      <div><b>{a.nome}</b><small>{[a.equipe ? 'Equipe DUCAI' : a.selo && 'Selo ' + SELOS[a.selo], data && dia(data)].filter(Boolean).join(' · ')}</small></div>
      {a.selo && <img className="bib-selo" src={`/selos/${a.selo}.webp`} alt={'Selo ' + SELOS[a.selo]} />}
    </div>
  )
}

export default function Biblioteca() {
  const { id } = useParams()
  return id ? <Material id={id} /> : <Lista />
}

function Lista() {
  const [f, setF] = useState({ busca: '', componente: '', ano: '', tipo: '' })
  const [d, setD] = useState(null)
  const [fim, setFim] = useState(true)
  const [msg, setMsg] = useState('')
  const ler = async (antes) => {
    const { data, error } = await supabase.rpc('com_biblioteca', { p_busca: f.busca.trim() || null, p_componente: f.componente || null, p_ano: +f.ano || null, p_tipo: f.tipo || null, p_antes: antes || null })
    if (error) return setMsg('Não foi possível abrir a biblioteca. Atualize a página.')
    setMsg(''); setFim(data.itens.length < 24)
    setD((x) => (antes ? { ...data, itens: [...x.itens, ...data.itens] } : data))
  }
  useEffect(() => { const t = setTimeout(() => ler(), 300); return () => clearTimeout(t) }, [f])
  const grupos = d?.grupos || []
  const componentes = [...new Set(grupos.map((g) => g.componente).filter(Boolean))]
  const anos = [...new Set(grupos.filter((g) => !f.componente || g.componente === f.componente).map((g) => g.ano).filter(Boolean))].sort((a, b) => a - b)
  const filtrando = f.busca.trim() || f.componente || f.ano || f.tipo
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  return (
    <section className="bib">
      <div className="topo-pagina">
        <h2>Biblioteca de materiais</h2>
        <p className="dica">Materiais compartilhados pelos professores, para ler, usar e baixar em PDF.</p>
        <div className="linha">
          <label className="campo bib-busca">Buscar<input type="search" placeholder="Tema, habilidade, palavra..." value={f.busca} onChange={set('busca')} /></label>
          <label className="campo">Disciplina<select value={f.componente} onChange={(e) => setF({ ...f, componente: e.target.value, ano: '' })}><option value="">Todas</option>{componentes.map((c) => <option key={c}>{c}</option>)}</select></label>
          <label className="campo">Ano ou série<select value={f.ano} onChange={set('ano')}><option value="">Todos</option>{anos.map((a) => <option key={a} value={a}>{rotuloAno(a)}</option>)}</select></label>
          <label className="campo">Tipo<select value={f.tipo} onChange={set('tipo')}><option value="">Todos</option>{Object.entries(TIPOS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
          {filtrando && <button type="button" className="link" onClick={() => setF({ busca: '', componente: '', ano: '', tipo: '' })}>Limpar</button>}
        </div>
      </div>
      {msg && <p className="aviso" role="alert">{msg}</p>}
      <h3>{filtrando ? 'Resultado da busca' : 'Últimas postagens'}</h3>
      {!d ? !msg && <p>Carregando...</p> : !d.itens.length ? <p className="dica">{filtrando ? 'Nenhum material encontrado.' : 'Ainda não há materiais. Compartilhe o primeiro pelo botão “Compartilhar com professores”, na DUCAI Sala, no plano semanal ou no plano trimestral.'}</p> : (
        <div className="bib-grade">{d.itens.map((m) => (
          <article key={m.id} className="bib-cartao">
            <Link to={'/biblioteca/' + m.id} className="bib-capa" aria-label={'Abrir ' + m.titulo}>
              <span className={'bib-faixa bib-' + m.tipo}>{TIPOS[m.tipo]}</span>
              <span className="bib-folha"><b>{m.titulo}</b>{m.amostra}</span>
            </Link>
            <div className="bib-corpo">
              <Autor a={m.autor} data={m.criado_em} />
              <b>{m.titulo}</b>
              <small className="dica">{[m.componente, anoDe(m.ano)].filter(Boolean).join(' · ')}</small>
            </div>
          </article>))}
        </div>)}
      {!fim && <button type="button" className="link" onClick={() => ler(d.itens[d.itens.length - 1].criado_em)}>Ver mais</button>}
      {componentes.length > 0 && <>
        <h3>Por disciplina e ano ou série</h3>
        <div className="bib-grupos">{componentes.map((c) => (
          <div key={c} className="bib-grupo"><b>{c}</b>
            <div>{grupos.filter((g) => g.componente === c).map((g) => (
              <button type="button" key={g.ano || 0} className="link" onClick={() => { setF({ busca: '', tipo: '', componente: c, ano: g.ano ? String(g.ano) : '' }); window.scrollTo(0, 0) }}>{anoDe(g.ano)} ({g.n})</button>))}
            </div>
          </div>))}
        </div></>}
    </section>
  )
}

function Material({ id }) {
  const [m, setM] = useState(undefined)
  useEffect(() => { supabase.rpc('com_material', { p_id: id }).then(({ data }) => setM(data)) }, [id])
  const voltar = <Link className="voltar nao-imprimir" to="/biblioteca">‹ Voltar para a biblioteca</Link>
  if (m === undefined) return <p>Carregando...</p>
  if (!m) return <>{voltar}<p className="aviso">Este material não está disponível.</p></>
  const a = m.anexo
  const bloco = (n, v) => <div className="bib-bloco" key={n}><h4>{n}</h4><p>{v}</p></div>
  return (
    <section className="bib bib-doc">
      {voltar}
      <div className="linha nao-imprimir">
        <button type="button" onClick={() => window.print()}>Baixar em PDF</button>
        <Link to={'/comunidade/' + m.id}>{a.tipo === 'atividade' ? 'Usar uma cópia ou comentar' : 'Copiar o texto ou comentar'}</Link>
      </div>
      <table className="bib-pagina">
        <tbody><tr><td>
          <img src="/logo-horizontal.jpg" alt="DUCAI" className="bib-logo" />
          <h2>{m.titulo}</h2>
          <p className="dica">{[TIPOS[a.tipo], m.componente, anoDe(m.ano)].filter(Boolean).join(' · ')}</p>
          <Autor a={m.autor} data={m.criado_em} />
          {m.texto && bloco('Recado de quem publicou', m.texto)}
          {a.habilidades?.length > 0 && bloco('Habilidades', a.habilidades.join(', '))}
          {Object.entries(CAMPOS).map(([k, n]) => a[k] && bloco(n, a[k]))}
          {(a.aulas || []).map((x, i) => bloco(`Aula ${i + 1}`, [x.habilidades?.join(', '), x.conteudo, x.metodologia, x.avaliacao && 'Avaliação: ' + x.avaliacao].filter(Boolean).join('\n')))}
          {a.palavras?.length > 0 && bloco('Palavras e dicas', a.palavras.map((x) => [x.palavra, (x.dicas || []).filter(Boolean).join('; ')].filter(Boolean).join(': ')).join('\n'))}
          {m.questoes.length > 0 && <div className="bib-bloco"><h4>Questões</h4><ol>{m.questoes.map((q, i) => (
            <li key={i}>
              {!/^\/itens\/encceja-20/.test(q.imagem || '') && <p>{q.enunciado}</p>}
              {q.imagem && <img src={q.imagem} alt="Imagem da questão" />}
              {q.formato !== 'aberta' && <ol type="a">{q.alternativas.map((x, j) => <li key={j}>{x}</li>)}</ol>}
            </li>))}</ol></div>}
          <p className="bib-credito">Material compartilhado por {m.autor.nome} na Rede DUCAI.</p>
        </td></tr></tbody>
        <tfoot><tr><td className="bib-rodape">
          <b>DUCAI</b> · <i>{SLOGAN}</i><br /><b>Nossa missão:</b> {MISSAO}<br />www.ducai.com.br · contato@ducai.com.br
        </td></tr></tfoot>
      </table>
    </section>
  )
}
