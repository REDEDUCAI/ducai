import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { anosDaRede, ANOS_EF, NIVEIS_MEDIO_EJA, rotuloAno, colunaComps } from '../lib/ano'
import { carregarBncc } from '../lib/bncc'
import { escolaDoContexto, modoDe } from '../lib/modo'
import { ImgQuestao, AltsQuestao, FORMATOS, ALTS_FIXAS } from '../lib/provas'
import { AUTORIZACAO_QUESTAO, REGRAS_AUTORIZACAO } from '../lib/compartilhar'
import { reduzirImagem, enviarImagem, minhaQuestao } from '../lib/imagem'
import RecorteImagem from '../components/RecorteImagem'

const NIVEIS = { facil: 'Fácil', medio: 'Médio', dificil: 'Difícil' }
const LETRAS = 'ABCDE'
const VAZIA = { enunciado: '', alternativas: ['', '', '', ''], correta: null, nivel: 'medio', fonte: '', descritor: '', formato: 'objetiva', linhas: 5, resolucao: '', compartilhada: false }

// Banco de questões (múltipla escolha, verdadeiro ou falso e abertas) por série, componente e habilidade/descritor (Currículo ES/BNCC)
export default function Questoes() {
  const { perfil } = useSessao()
  const autonomo = modoDe(perfil) === 'autonomo'
  const gestor = !autonomo && (perfil.papel === 'admin' || perfil.papel === 'pedagogo')
  const [comps, setComps] = useState([])
  const [sp] = useSearchParams()
  const [comp, setComp] = useState('')
  const [ano, setAno] = useState(Number(sp.get('ano')) || 6)
  const [hab, setHab] = useState('')
  const [curr, setCurr] = useState([])
  const [lista, setLista] = useState([]) // só o necessário para contar e filtrar
  const [det, setDet] = useState({}) // conteúdo completo, baixado só das questões na tela
  const [q, setQ] = useState(null)
  const [corte, setCorte] = useState(null)
  const [msg, setMsg] = useState('')
  const [soMinhas, setSoMinhas] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [faltaAutorizar, setFaltaAutorizar] = useState(false)
  const c = comps.find((x) => x.id === comp)

  useEffect(() => { (autonomo ? supabase.from('componentes').select('id,codigo,nome') : supabase.from('componentes').select('id,codigo,nome').eq(colunaComps(), true)).order('nome').then(({ data }) => { setComps(data || []); if (data?.length) setComp(data.find((x) => x.id === sp.get('comp'))?.id || data.find((x) => x.codigo === 'MA')?.id || data[0].id) }) }, [])
  useEffect(() => { if (c) carregarBncc(c.codigo).then(setCurr); setHab('') }, [comp])
  async function carregar() {
    if (!comp) return
    const { data } = await supabase.from('questoes').select('id,habilidade,autor_id,situacao,compartilhada,fonte').eq('componente_id', comp).eq('ano', ano).eq('adaptada', false).order('criado_em', { ascending: false })
    setDet({}); setLista(data || [])
  }
  useEffect(() => { carregar() }, [comp, ano])

  const habs = useMemo(() => curr.filter((h) => h.a?.includes(ano)), [curr, ano])
  const conta = (cod) => lista.filter((x) => x.habilidade === cod).length
  const h = habs.find((x) => x.c === hab)
  const daHab = hab ? lista.filter((x) => x.habilidade === hab) : lista
  const minhas = daHab.filter((x) => minhaQuestao(x, perfil))
  const visiveis = soMinhas ? minhas : daHab

  const [mostrar, setMostrar] = useState(40) // desenha aos poucos: o banco é grande e pesa no celular
  useEffect(() => setMostrar(40), [comp, ano, hab, soMinhas])
  const faltam = visiveis.slice(0, mostrar).filter((x) => !det[x.id]).map((x) => x.id).join()
  useEffect(() => {
    if (!faltam) return
    supabase.from('questoes').select('*').in('id', faltam.split(',')).then(({ data, error }) => {
      if (error) return setMsg('Erro ao carregar as questões: ' + error.message)
      setDet((d) => ({ ...d, ...Object.fromEntries(data.map((y) => [y.id, y])) }))
    })
  }, [faltam])
  const criar = () => { setMsg(''); setFaltaAutorizar(false); setQ({ ...VAZIA, descritor: h?.d && h.d !== 'Não há.' ? h.d : '' }) }
  // Vindo da montagem da prova (?nova=1), o cadastro já abre
  useEffect(() => { if (sp.get('nova')) criar() }, [])

  async function salvar(e) {
    e.preventDefault()
    // Só o autor autoriza o compartilhamento (pedagogo e administração editam questões alheias sem a caixa)
    const minha = !q.id || q.autor_id === perfil.id
    if (minha && !q.compartilhada) return setFaltaAutorizar(true)
    const fixas = ALTS_FIXAS[q.formato]
    const alts = fixas || q.alternativas.map((a) => a.trim()).filter(Boolean)
    if (!hab) return setMsg('Escolha a habilidade.')
    if (alts.length < 4 && !fixas) return setMsg('Preencha pelo menos 4 alternativas.')
    if (q.formato !== 'aberta' && (q.correta == null || (!fixas && !q.alternativas[q.correta]?.trim()))) return setMsg(q.formato === 'vf' ? 'Marque se a afirmação é verdadeira ou falsa.' : 'Marque a alternativa correta.')
    const correta = q.formato === 'aberta' ? 0 : fixas ? q.correta : alts.indexOf(q.alternativas[q.correta].trim())
    const d = { componente_id: comp, ano, habilidade: hab, trimestre: h?.tri?.[0] || null, nivel: q.nivel, enunciado: q.enunciado.trim(), alternativas: alts, correta, formato: q.formato, linhas: Number(q.linhas) || 5, resolucao: q.resolucao?.trim() || null,
      fonte: q.fonte.trim() || null, descritor: q.descritor.trim() || null, ...(minha ? { compartilhada: true } : {}) }
    // A imagem só é enviada depois que tudo foi conferido
    setEnviando(true)
    try {
      if (q.nova) d.imagem = await enviarImagem(q.nova.blob, perfil.id)
      else if (q.id && !q.imagem) d.imagem = null
    } catch (err) { setEnviando(false); return setMsg('Erro ao enviar a imagem: ' + err.message) }
    const r = q.id ? await supabase.from('questoes').update(d).eq('id', q.id) : await supabase.from('questoes').insert({ ...d, escola_id: autonomo ? null : escolaDoContexto(perfil) })
    setEnviando(false)
    if (r.error) return setMsg('Erro: ' + r.error.message)
    setMsg('Questão salva.'); setQ(null); carregar()
  }
  async function escolherImagem(e) {
    const arq = e.target.files?.[0]
    e.target.value = ''
    if (!arq) return
    try { const blob = await reduzirImagem(arq); setMsg(''); setQ((v) => ({ ...v, nova: { blob, url: URL.createObjectURL(blob) } })) } catch (err) { setMsg('Erro: ' + err.message) }
  }
  const aprovarTodas = async () => { const ids = visiveis.filter((x) => x.situacao !== 'aprovada').map((x) => x.id); if (!ids.length) return; const { error } = await supabase.from('questoes').update({ situacao: 'aprovada', aprovada_por: perfil.id }).in('id', ids); setMsg(error ? 'Erro: ' + error.message : ids.length + ' questões aprovadas.'); carregar() }
  const aprovar = async (x, ok) => { const { error } = await supabase.from('questoes').update({ situacao: ok ? 'aprovada' : 'rascunho', aprovada_por: ok ? perfil.id : null }).eq('id', x.id); setMsg(error ? 'Erro: ' + error.message : ok ? 'Questão aprovada: já pode entrar nas provas.' : 'Questão voltou para rascunho.'); carregar() }
  const excluir = async (x) => { if (!window.confirm('Excluir esta questão?')) return; const { error } = await supabase.from('questoes').delete().eq('id', x.id); setMsg(error ? 'Erro: ' + error.message : 'Questão excluída.'); carregar() }
  const editar = (x) => { setFaltaAutorizar(false); const alts = ALTS_FIXAS[x.formato] ? ['', '', '', ''] : [...x.alternativas]; while (alts.length < 4) alts.push(''); setQ({ ...x, alternativas: alts, fonte: x.fonte || '', descritor: x.descritor || '', resolucao: x.resolucao || '' }); setHab(x.habilidade) }

  return (
    <section>
      <div className="topo-pagina">
        <h2>Banco de questões</h2>
        <p className="dica">Questões de múltipla escolha, verdadeiro ou falso e abertas, organizadas por série, componente e habilidade (Currículo do ES/BNCC), com o descritor quando houver. {autonomo ? 'As questões que você grava entram no banco compartilhado e podem ser usadas por você e por outros professores.' : 'O professor cadastra e a questão entra no banco compartilhado; o pedagogo revisa e aprova. Nas provas da rede entram só as questões aprovadas.'} Item copiado de avaliação pública deve ter a fonte citada.</p>
        <div className="linha">
          <select value={comp} onChange={(e) => setComp(e.target.value)}>{comps.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select>
          <div className="abas">{anosDaRede().map((a) => <button key={a} className={a === ano ? '' : 'link'} onClick={() => { setAno(a); setHab('') }}>{rotuloAno(a)}</button>)}
            {autonomo && <select value={ano > 9 ? ano : ''} onChange={(e) => { setAno(Number(e.target.value)); setHab('') }}><option value="" disabled>Ensino Médio e EJA</option>{NIVEIS_MEDIO_EJA.map((a) => <option key={a} value={a}>{rotuloAno(a)}</option>)}</select>}</div>
        </div>
      </div>
      <label className="campo-rotulo">Habilidade (entre parênteses: questões no banco)
        <select value={hab} onChange={(e) => setHab(e.target.value)}>
          <option value="">Todas as habilidades · {rotuloAno(ano)} ({lista.length})</option>
          {habs.map((x) => <option key={x.c} value={x.c}>{x.c} ({conta(x.c)}) {x.tri?.length ? `· ${x.tri.join('/')}º tri` : ''} · {x.t.slice(0, 90)}…</option>)}
        </select></label>
      {h && <div className="bloco"><b>{h.c}</b> {h.t}{h.d && h.d !== 'Não há.' && <p className="dica"><b>Descritor(es):</b> {h.d}</p>}</div>}
      {!q && <button className="verde criar-questao" onClick={criar}>✏️ Criar minha questão{hab ? ` para ${hab}` : ''}</button>}
      {msg && <p className="aviso">{msg}</p>}

      {q && <form className="cartao q-form" onSubmit={salvar}>
        <h3>{q.id ? 'Editar questão' : 'Criar minha questão'} · {c?.nome} · {rotuloAno(ano)}</h3>
        <label className="campo-rotulo">Habilidade<select value={hab} onChange={(e) => setHab(e.target.value)} required><option value="">Escolha a habilidade</option>{habs.map((x) => <option key={x.c} value={x.c}>{x.c} · {x.t.slice(0, 90)}…</option>)}</select></label>
        <div className="abas">{Object.entries(FORMATOS).map(([k, v]) => <button key={k} type="button" className={q.formato === k ? '' : 'link'} onClick={() => setQ({ ...q, formato: k, correta: null })}>{v}</button>)}</div>
        <label className="campo-rotulo">{q.formato === 'vf' ? 'Afirmação' : 'Enunciado'}<textarea rows={4} value={q.enunciado} onChange={(e) => setQ({ ...q, enunciado: e.target.value })} required /></label>
        <div className="campo-imagem">
          <label className="botao-imagem">🖼 {q.nova || q.imagem ? 'Trocar imagem' : 'Inserir imagem (opcional)'}<input type="file" accept="image/*" onChange={escolherImagem} hidden /></label>
          {(q.nova || q.imagem) && <><button type="button" className="link" onClick={() => setQ({ ...q, nova: null, imagem: null })}>Retirar imagem</button><img className="q-img" src={q.nova?.url || q.imagem} alt="Imagem da questão" /></>}
        </div>
        {q.formato === 'vf' && <div className="linha">{ALTS_FIXAS.vf.map((a, i) => <label key={a} className="caixa"><input type="radio" name="correta" checked={q.correta === i} onChange={() => setQ({ ...q, correta: i })} /> {a}</label>)}</div>}
        {q.formato === 'aberta' && <>
          <label className="campo-rotulo">Resposta esperada (só você vê; sai no gabarito)<textarea rows={3} value={q.resolucao} onChange={(e) => setQ({ ...q, resolucao: e.target.value })} /></label>
          <label className="campo-rotulo">Linhas para o aluno escrever<input type="number" min="1" max="20" value={q.linhas} onChange={(e) => setQ({ ...q, linhas: e.target.value })} /></label>
          <p className="dica">Você corrige marcando Certa, Parcial (meio ponto) ou Errada, na tela ou no cartão-resposta.</p>
        </>}
        {q.formato === 'objetiva' && q.alternativas.map((a, i) => (
          <label key={i} className="q-alt"><input type="radio" name="correta" checked={q.correta === i} onChange={() => setQ({ ...q, correta: i })} title="Correta" />
            <b>{LETRAS[i]})</b><input value={a} onChange={(e) => { const v = [...q.alternativas]; v[i] = e.target.value; setQ({ ...q, alternativas: v }) }} placeholder={i < 4 ? 'Obrigatória' : 'Opcional'} /></label>
        ))}
        {q.formato === 'objetiva' && q.alternativas.length < 5 && <button type="button" className="link" onClick={() => setQ({ ...q, alternativas: [...q.alternativas, ''] })}>+ alternativa E</button>}
        {q.formato === 'objetiva' && <p className="dica">Marque a bolinha da alternativa correta.</p>}
        <div className="linha form-cpf">
          <label className="campo-rotulo">Nível<select value={q.nivel} onChange={(e) => setQ({ ...q, nivel: e.target.value })}>{Object.entries(NIVEIS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label className="campo-rotulo">Descritor (opcional)<input value={q.descritor} onChange={(e) => setQ({ ...q, descritor: e.target.value })} /></label>
          <label className="campo-rotulo">Fonte (se não for autoral)<input value={q.fonte} onChange={(e) => setQ({ ...q, fonte: e.target.value })} placeholder="Ex.: SAEB 2019, item público" /></label>
        </div>
        {(!q.id || q.autor_id === perfil.id) && <div className={'autoriza' + (faltaAutorizar && !q.compartilhada ? ' falta' : '')}>
          <label className="caixa"><input type="checkbox" checked={!!q.compartilhada} disabled={!!q.id && lista.find((x) => x.id === q.id)?.compartilhada} onChange={(e) => setQ({ ...q, compartilhada: e.target.checked })} /> <span>{AUTORIZACAO_QUESTAO}</span></label>
          <p className="dica">{REGRAS_AUTORIZACAO}</p>
          {faltaAutorizar && !q.compartilhada && <p role="alert"><b>Para gravar a questão, marque a caixa de autorização acima.</b></p>}
        </div>}
        <div className="linha"><button disabled={enviando}>{enviando ? 'Enviando...' : 'Salvar questão'}</button><button type="button" className="link" onClick={() => setQ(null)}>Cancelar</button></div>
      </form>}

      {gestor && visiveis.some((x) => x.situacao !== 'aprovada') && <div className="linha"><button className="verde" onClick={aprovarTodas}>✓ Aprovar todas desta lista ({visiveis.filter((x) => x.situacao !== 'aprovada').length})</button></div>}
      <div className="abas fontes">
        <button type="button" className={soMinhas ? 'link' : ''} onClick={() => setSoMinhas(false)}>📚 Banco ({daHab.length})</button>
        <button type="button" className={soMinhas ? '' : 'link'} onClick={() => setSoMinhas(true)}>✍️ Minhas questões ({minhas.length})</button>
      </div>
      <div className="q-lista">
        {faltam && <p className="dica">Carregando questões...</p>}
        {visiveis.slice(0, mostrar).map((r) => det[r.id]).filter(Boolean).map((x) => (
          <div key={x.id} className="cartao q-item">
            <div className="q-cab"><b>{x.habilidade}</b> <span className="selo">{NIVEIS[x.nivel]}</span>{x.formato !== 'objetiva' && <> <span className="selo">{FORMATOS[x.formato]}</span></>} <span className={'selo ' + (x.situacao === 'aprovada' ? 'ok' : 'alerta')}>{x.situacao === 'aprovada' ? 'Aprovada' : x.autor_id !== perfil.id && x.compartilhada ? 'Compartilhada, não revisada' : autonomo ? 'Minha questão' : 'Rascunho'}</span>{x.compartilhada && x.autor_id === perfil.id && <> <span className="selo ok">Compartilhada</span></>}{x.uso === 'pedagogico' && x.fonte && <span className="selo">Uso pedagógico</span>}{x.fonte && <small className="dica">Fonte: {x.fonte_link ? <a href={x.fonte_link} target="_blank" rel="noreferrer">{x.fonte}</a> : x.fonte}</small>}</div>
            {(() => { const hh = curr.find((k) => k.c === x.habilidade && k.a?.includes(x.ano)) || curr.find((k) => k.c === x.habilidade); const ds = x.descritor || (hh?.d && hh.d !== 'Não há.' ? hh.d : ''); return <div className="q-hab"><div><b>Habilidade {x.habilidade}:</b> {hh?.t || '—'}</div>{ds && <div><b>Descritor:</b> {ds}</div>}</div> })()}
            {!/^\/itens\/encceja-20/.test(x.imagem || '') && <p className="q-enun" style={{ whiteSpace: 'pre-line' }}>{x.enunciado}</p>}
            {x.imagem && <ImgQuestao className="q-img" src={x.imagem} />}
            <AltsQuestao q={x} />
            {x.resolucao && <details className="q-resol"><summary>{x.formato === 'aberta' ? 'Ver resposta esperada' : 'Ver resolução'}</summary>{/^(https?:|\/)/.test(x.resolucao) ? <img className="q-img" src={x.resolucao} alt="Resolução" referrerPolicy="no-referrer" /> : <p style={{ whiteSpace: 'pre-line' }}>{x.resolucao}</p>}</details>}
            <div className="linha">
              {(x.situacao === 'rascunho' && x.autor_id === perfil.id || gestor) && <button className="link" onClick={() => editar(x)}>Editar</button>}
              {x.imagem && (x.situacao === 'rascunho' && x.autor_id === perfil.id || gestor) && <button className="link" onClick={() => setCorte(x)}>✂️ Recortar imagem</button>}
              {gestor && <button className={x.situacao === 'aprovada' ? 'link' : 'verde'} onClick={() => aprovar(x, x.situacao !== 'aprovada')}>{x.situacao === 'aprovada' ? 'Voltar para rascunho' : '✓ Aprovar'}</button>}
              {(x.situacao === 'rascunho' && x.autor_id === perfil.id || perfil.papel === 'admin') && <button className="link" onClick={() => excluir(x)}>Excluir</button>}
            </div>
          </div>
        ))}
        {corte && <RecorteImagem questao={corte} onFechar={() => setCorte(null)} onSalvo={(m) => { setDet((d) => ({ ...d, [corte.id]: { ...d[corte.id], ...m } })); setCorte(null); setMsg('Imagem recortada e salva.') }} />}
        {visiveis.length > mostrar && <button type="button" onClick={() => setMostrar(mostrar + 40)}>Mostrar mais ({visiveis.length - mostrar})</button>}
        {!visiveis.length && <p className="dica">Nenhuma questão {hab ? 'para esta habilidade' : `(${rotuloAno(ano)}) neste componente`} ainda.</p>}
      </div>
    </section>
  )
}
