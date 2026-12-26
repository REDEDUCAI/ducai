import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { useAutoSalvar, StatusSalvo } from '../lib/autosalvar'
import { ANOS_EF, rotuloAno } from '../lib/ano'
import { anoDaTurma } from '../lib/bncc'
import { useOpcoes } from '../lib/opcoes'
import { modoDe } from '../lib/modo'
import { ImgQuestao } from '../lib/provas'
import { JOGOS, palavraDaQuestao, palavrasValidas, podeJogar, semAcento } from '../lib/sala'
import '../components/sala/sala.css'

const LINHA = () => ({ palavra: '', dicas: ['', ''] })
const MAX = 40

// Uma atividade: palavras com dicas + questões do banco. Salva sozinha; só é criada quando há título, palavra ou questão.
export default function SalaAtividade() {
  const { id } = useParams()
  const nav = useNavigate()
  const { perfil } = useSessao()
  const idRef = useRef(null)
  const [a, setA] = useState(null)
  const [comps, setComps] = useState([])
  const { opcoes } = useOpcoes(perfil)
  const [qs, setQs] = useState({})
  const [banco, setBanco] = useState(null)
  const [textos, setTextos] = useState(null)
  const [busca, setBusca] = useState('')
  const [hab, setHab] = useState('')
  const [msg, setMsg] = useState('')

  useEffect(() => { supabase.from('componentes').select('id,nome,fundamental').order('nome').then(({ data }) => setComps(data || [])) }, [])
  useEffect(() => {
    if (id === 'nova') { idRef.current = null; setA({ titulo: '', componente_id: localStorage.getItem('ducai-ultima-disciplina') || '', ano: 6, palavras: [LINHA(), LINHA(), LINHA()], questoes: [] }); return }
    if (idRef.current === id) return
    supabase.from('sala_atividades').select('*').eq('id', id).eq('modelo', false).maybeSingle().then(async ({ data }) => {
      if (!data) return setMsg('Atividade não encontrada.')
      idRef.current = id
      if (data.questoes.length) { const r = await supabase.from('questoes').select('*').in('id', data.questoes); setQs(Object.fromEntries((r.data || []).map((q) => [q.id, q]))) }
      setA({ ...data, componente_id: data.componente_id || '', ano: data.ano || 6, palavras: data.palavras.length ? data.palavras.map((p) => ({ palavra: p.palavra, dicas: [...p.dicas, '', ''].slice(0, Math.max(2, p.dicas.length)) })) : [LINHA()] })
    })
  }, [id])
  // Baixa pouco: primeiro só código e habilidade; o texto para a busca só se buscar; a questão inteira só das 20 na tela
  const consulta = (campos) => {
    const q = supabase.from('questoes').select(campos).eq('componente_id', a.componente_id).eq('ano', a.ano).eq('adaptada', false)
    return (modoDe(perfil) === 'autonomo' ? q.or(`situacao.eq.aprovada,autor_id.eq.${perfil.id}`) : q.eq('situacao', 'aprovada')).order('habilidade').order('id').limit(1000)
  }
  const chave = a?.componente_id ? `${a.componente_id}/${a.ano}` : ''
  useEffect(() => {
    setTextos(null); setHab('')
    if (!chave) return setBanco([])
    let vale = true
    setBanco(null)
    consulta('id,habilidade,formato').then(({ data }) => vale && setBanco((data || []).filter((x) => x.formato !== 'aberta')))
    return () => { vale = false }
  }, [chave])
  const buscando = !!busca.trim()
  useEffect(() => {
    if (!chave || !buscando || textos?.chave === chave) return
    let vale = true
    consulta('id,enunciado').then(({ data }) => vale && setTextos({ chave, por: Object.fromEntries((data || []).map((x) => [x.id, semAcento(x.enunciado || '')])) }))
    return () => { vale = false }
  }, [chave, buscando])
  const esperaBusca = buscando && textos?.chave !== chave
  const achadas = !a || !banco || esperaBusca ? [] : banco.filter((q) => !a.questoes.includes(q.id) && (!hab || q.habilidade === hab) && (!buscando || textos.por[q.id]?.includes(semAcento(busca.trim()))))
  const naTela = achadas.slice(0, 20).map((q) => q.id)
  const faltam = naTela.filter((x) => !qs[x])
  useEffect(() => {
    if (faltam.length) supabase.from('questoes').select('*').in('id', faltam).then(({ data }) => setQs((v) => ({ ...v, ...Object.fromEntries((data || []).map((q) => [q.id, q])) })))
  }, [faltam.join()])
  async function salvar() {
    const palavras = palavrasValidas(a.palavras)
    if (!idRef.current && !a.titulo.trim() && !palavras.length && !a.questoes.length) return true
    const d = { titulo: a.titulo.trim() || 'Atividade sem título', componente_id: a.componente_id || null, ano: a.ano, palavras, questoes: a.questoes, atualizado_em: new Date().toISOString() }
    const t = supabase.from('sala_atividades')
    const r = idRef.current ? await t.update(d).eq('id', idRef.current).select('id').maybeSingle() : await t.insert(d).select('id').single()
    if (r.error) return r.error.message
    if (!r.data) return 'esta atividade foi excluída em outra tela'
    if (!idRef.current) { idRef.current = r.data.id; if (location.pathname.endsWith('/sala/atividade/nova')) nav('/sala/atividade/' + r.data.id, { replace: true }) }
    return true
  }
  const s = useAutoSalvar(salvar)
  const set = (c) => { setA((x) => ({ ...x, ...c })); s.agendar() }
  const [indo, setIndo] = useState('')
  // Ao jogar, espera o salvamento terminar antes de abrir o jogo
  useEffect(() => { if (indo && idRef.current && s.estado === 'salvo') nav(`/sala/jogar/${idRef.current}/${indo}`) ; if (s.estado === 'erro') setIndo('') }, [indo, s.estado])
  const jogar = (k) => { if (idRef.current && (!s.estado || s.estado === 'salvo')) nav(`/sala/jogar/${idRef.current}/${k}`); else { s.agendar(); setIndo(k); s.agora() } }

  const habs = useMemo(() => [...new Set((banco || []).map((q) => q.habilidade))].sort(), [banco])
  if (!a) return <p>{msg || 'Carregando...'}</p>
  // Médio e EJA só aparecem para quem tem turma dessas séries ou etapas
  const anos = [...new Set([...ANOS_EF, ...(opcoes || []).map((o) => anoDaTurma(o.turma)), a.ano])].filter(Boolean).sort((x, y) => x - y)
  const compsVis = comps.filter((c) => c.fundamental || c.id === a.componente_id || (opcoes || []).some((o) => o.comp.id === c.id))
  const linha = (i, c) => set({ palavras: a.palavras.map((p, j) => (j === i ? { ...p, ...c } : p)) })
  const incluir = (q) => { if (a.questoes.length >= MAX) return setMsg(`Cada atividade tem até ${MAX} questões.`); setQs({ ...qs, [q.id]: q }); set({ questoes: [...a.questoes, q.id] }) }
  function virarPalavra(q) {
    const p = palavraDaQuestao(q), livres = a.palavras.filter((x) => x.palavra.trim() || x.dicas.some((d) => d.trim()))
    if (livres.length >= MAX) return setMsg(`Cada atividade tem até ${MAX} palavras.`)
    if (livres.some((x) => semAcento(x.palavra) === semAcento(p.palavra))) return setMsg(`“${p.palavra}” já está na lista.`)
    set({ palavras: [...livres, { palavra: p.palavra, dicas: [...p.dicas, ''] }] }); setMsg(`“${p.palavra}” entrou na lista de palavras. Confira a dica.`)
  }
  const questao = (q, acoes) => (
    <li key={q.id} className="cartao q-item"><div className="q-cab"><b>{q.habilidade}</b>{q.fonte && <small className="dica">Fonte: {q.fonte}</small>}</div>
      <details><summary>{(q.enunciado || '').slice(0, 180)}{q.enunciado?.length > 180 && '…'}</summary>
        {q.enunciado?.length > 180 && <p className="q-enun">{q.enunciado}</p>}{q.imagem && <ImgQuestao className="q-img" src={q.imagem} />}
        <ol type="A" className="q-alts">{q.alternativas.map((x, j) => <li key={j} className={j === q.correta ? 'q-certa' : ''}>{x}</li>)}</ol></details>
      <div className="linha">{acoes}</div></li>)
  return (
    <section className="sl-editor">
      <Link className="voltar" to="/sala">‹ Voltar para a DUCAI Sala</Link>
      <h2>{idRef.current ? 'Editar atividade' : 'Nova atividade'}</h2>
      <div className="linha form-cpf">
        <label className="campo-rotulo" style={{ flex: 2 }}>Título<input value={a.titulo} maxLength={120} onChange={(e) => set({ titulo: e.target.value })} onBlur={s.agora} placeholder="Ex.: Sistema Solar" /></label>
        <label className="campo-rotulo">Disciplina<select value={a.componente_id} onChange={(e) => set({ componente_id: e.target.value })}><option value="">Escolha</option>{compsVis.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></label>
        <label className="campo-rotulo">Ano<select value={a.ano} onChange={(e) => set({ ano: Number(e.target.value) })}>{anos.map((x) => <option key={x} value={x}>{rotuloAno(x)}</option>)}</select></label>
      </div>
      <div className="sl-barra"><span>Jogar:</span>{Object.entries(JOGOS).map(([k, j]) => <button key={k} className="verde" disabled={!podeJogar(a, k) || !!indo} title={podeJogar(a, k) ? j.desc : MINIMO[k]} onClick={() => jogar(k)}>{j.icone} {j.nome}</button>)}<StatusSalvo estado={s.estado} erro={s.erro} /></div>
      {msg && <p className="aviso" role="status">{msg}</p>}

      <h3>Palavras e dicas</h3>
      <p className="dica">Servem para a forca, a cruzadinha, a roleta e também para o quiz. Quiz e cruzadinha pedem pelo menos 3 palavras com dica.</p>
      <ol className="sl-palavras">{a.palavras.map((p, i) => (
        <li key={i}><input value={p.palavra} maxLength={40} onChange={(e) => linha(i, { palavra: e.target.value })} placeholder="Palavra" aria-label={`Palavra ${i + 1}`} />
          {p.dicas.map((d, j) => <input key={j} value={d} maxLength={240} onChange={(e) => linha(i, { dicas: p.dicas.map((x, k) => (k === j ? e.target.value : x)) })} placeholder={j ? 'Outra dica (opcional)' : 'Dica'} aria-label={`Dica ${j + 1} da palavra ${i + 1}`} />)}
          <button className="link" onClick={() => set({ palavras: a.palavras.filter((_, j) => j !== i) })} aria-label={`Retirar a palavra ${i + 1}`}>Retirar</button></li>))}</ol>
      <button className="link" disabled={a.palavras.length >= MAX} onClick={() => setA({ ...a, palavras: [...a.palavras, LINHA()] })}>+ Palavra</button>

      <h3>Questões do quiz ({a.questoes.length})</h3>
      {a.questoes.length ? <ul className="q-lista">{a.questoes.map((x) => qs[x] && questao(qs[x], <button className="link" onClick={() => set({ questoes: a.questoes.filter((y) => y !== x) })}>Retirar</button>))}</ul> : <p className="dica">Opcional: escolha questões do banco abaixo. Sem elas, o quiz usa as palavras e as dicas.</p>}

      <h3>Banco de questões</h3>
      <div className="linha"><input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar no enunciado" aria-label="Buscar no enunciado" />
        <select value={hab} onChange={(e) => setHab(e.target.value)} aria-label="Habilidade"><option value="">Todas as habilidades</option>{habs.map((h) => <option key={h}>{h}</option>)}</select></div>
      {!a.componente_id ? <p className="dica">Escolha a disciplina para ver as questões.</p> : !banco || esperaBusca ? <p>Carregando...</p> : !achadas.length ? <p className="dica">Nenhuma questão encontrada.</p> : <>
        <p className="dica">{achadas.length === 1 ? '1 questão encontrada' : `${achadas.length} questões encontradas`}{achadas.length > 20 && '; mostrando as 20 primeiras. Use a busca ou a habilidade para filtrar'}.</p>
        <ul className="q-lista">{naTela.map((x) => qs[x]).filter(Boolean).map((q) => questao(q, <><button onClick={() => incluir(q)}>+ Incluir no quiz</button>{palavraDaQuestao(q) && <button className="link" onClick={() => virarPalavra(q)}>Usar a resposta como palavra</button>}</>))}</ul></>}
    </section>
  )
}
const MINIMO = { quiz: 'Inclua uma questão ou 3 palavras com dica', cruzadinha: 'Inclua pelo menos 3 palavras com dica, sem espaço', forca: 'Inclua pelo menos 1 palavra', roleta: 'Inclua pelo menos 1 palavra' }
