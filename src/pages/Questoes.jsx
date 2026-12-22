import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { ANOS_EF, NIVEIS_MEDIO_EJA, rotuloAno } from '../lib/ano'
import { carregarBncc } from '../lib/bncc'
import { escolaDoContexto, modoDe } from '../lib/modo'
import { ImgQuestao } from '../lib/provas'
import RecorteImagem from '../components/RecorteImagem'

const ANOS = ANOS_EF
const NIVEIS = { facil: 'Fácil', medio: 'Médio', dificil: 'Difícil' }
const LETRAS = 'ABCDE'
const VAZIA = { enunciado: '', alternativas: ['', '', '', ''], correta: null, nivel: 'medio', fonte: '', descritor: '' }

// Banco de questões objetivas por série, componente e habilidade/descritor (Currículo ES/BNCC)
export default function Questoes() {
  const { perfil } = useSessao()
  const autonomo = modoDe(perfil) === 'autonomo'
  const gestor = !autonomo && (perfil.papel === 'admin' || perfil.papel === 'pedagogo')
  const [comps, setComps] = useState([])
  const [comp, setComp] = useState('')
  const [ano, setAno] = useState(6)
  const [hab, setHab] = useState('')
  const [curr, setCurr] = useState([])
  const [lista, setLista] = useState([])
  const [q, setQ] = useState(null)
  const [corte, setCorte] = useState(null)
  const [msg, setMsg] = useState('')
  const c = comps.find((x) => x.id === comp)

  useEffect(() => { (autonomo ? supabase.from('componentes').select('id,codigo,nome') : supabase.from('componentes').select('id,codigo,nome').eq('fundamental', true)).order('nome').then(({ data }) => { setComps(data || []); if (data?.length) setComp(data.find((x) => x.codigo === 'MA')?.id || data[0].id) }) }, [])
  useEffect(() => { if (c) carregarBncc(c.codigo).then(setCurr); setHab('') }, [comp])
  async function carregar() {
    if (!comp) return
    const { data } = await supabase.from('questoes').select('*').eq('componente_id', comp).eq('ano', ano).eq('adaptada', false).order('criado_em', { ascending: false })
    setLista(data || [])
  }
  useEffect(() => { carregar() }, [comp, ano])

  const habs = useMemo(() => curr.filter((h) => h.a?.includes(ano)), [curr, ano])
  const conta = (cod) => lista.filter((x) => x.habilidade === cod).length
  const h = habs.find((x) => x.c === hab)
  const visiveis = hab ? lista.filter((x) => x.habilidade === hab) : lista

  async function salvar(e) {
    e.preventDefault()
    const alts = q.alternativas.map((a) => a.trim()).filter(Boolean)
    if (!hab) return setMsg('Escolha a habilidade.')
    if (alts.length < 4) return setMsg('Preencha pelo menos 4 alternativas.')
    if (q.correta == null || !q.alternativas[q.correta]?.trim()) return setMsg('Marque a alternativa correta.')
    const correta = alts.indexOf(q.alternativas[q.correta].trim())
    const d = { componente_id: comp, ano, habilidade: hab, trimestre: h?.tri?.[0] || null, nivel: q.nivel, enunciado: q.enunciado.trim(), alternativas: alts, correta,
      fonte: q.fonte.trim() || null, descritor: q.descritor.trim() || null }
    const r = q.id ? await supabase.from('questoes').update(d).eq('id', q.id) : await supabase.from('questoes').insert({ ...d, escola_id: autonomo ? null : escolaDoContexto(perfil) })
    if (r.error) return setMsg('Erro: ' + r.error.message)
    setMsg('Questão salva.'); setQ(null); carregar()
  }
  const aprovarTodas = async () => { const ids = visiveis.filter((x) => x.situacao !== 'aprovada').map((x) => x.id); if (!ids.length) return; const { error } = await supabase.from('questoes').update({ situacao: 'aprovada', aprovada_por: perfil.id }).in('id', ids); setMsg(error ? 'Erro: ' + error.message : ids.length + ' questões aprovadas.'); carregar() }
  const aprovar = async (x, ok) => { const { error } = await supabase.from('questoes').update({ situacao: ok ? 'aprovada' : 'rascunho', aprovada_por: ok ? perfil.id : null }).eq('id', x.id); setMsg(error ? 'Erro: ' + error.message : ok ? 'Questão aprovada: já pode entrar nas provas.' : 'Questão voltou para rascunho.'); carregar() }
  const excluir = async (x) => { if (!window.confirm('Excluir esta questão?')) return; const { error } = await supabase.from('questoes').delete().eq('id', x.id); setMsg(error ? 'Erro: ' + error.message : 'Questão excluída.'); carregar() }
  const editar = (x) => { const alts = [...x.alternativas]; while (alts.length < 4) alts.push(''); setQ({ ...x, alternativas: alts, fonte: x.fonte || '', descritor: x.descritor || '' }); setHab(x.habilidade) }

  return (
    <section>
      <h2>Banco de questões</h2>
      <p className="dica">Questões objetivas organizadas por série, componente e habilidade (Currículo do ES/BNCC), com o descritor quando houver. {autonomo ? 'As questões que você cadastra ficam só com você e já podem entrar nas suas provas.' : 'O professor cadastra; o pedagogo revisa e aprova. Só questões aprovadas entram nas provas.'} Item copiado de avaliação pública deve ter a fonte citada.</p>
      <div className="linha">
        <select value={comp} onChange={(e) => setComp(e.target.value)}>{comps.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select>
        <div className="abas">{ANOS.map((a) => <button key={a} className={a === ano ? '' : 'link'} onClick={() => { setAno(a); setHab('') }}>{a}º ano</button>)}
          {autonomo && <select value={ano > 9 ? ano : ''} onChange={(e) => { setAno(Number(e.target.value)); setHab('') }}><option value="" disabled>Ensino Médio e EJA</option>{NIVEIS_MEDIO_EJA.map((a) => <option key={a} value={a}>{rotuloAno(a)}</option>)}</select>}</div>
      </div>
      <label className="campo-rotulo">Habilidade (entre parênteses: questões no banco)
        <select value={hab} onChange={(e) => setHab(e.target.value)}>
          <option value="">Todas as habilidades · {rotuloAno(ano)} ({lista.length})</option>
          {habs.map((x) => <option key={x.c} value={x.c}>{x.c} ({conta(x.c)}) {x.tri?.length ? `· ${x.tri.join('/')}º tri` : ''} · {x.t.slice(0, 90)}…</option>)}
        </select></label>
      {h && <div className="bloco"><b>{h.c}</b> {h.t}{h.d && h.d !== 'Não há.' && <p className="dica"><b>Descritor(es):</b> {h.d}</p>}</div>}
      {!q && <button onClick={() => { if (!hab) return setMsg('Escolha a habilidade antes de cadastrar a questão.'); setMsg(''); setQ({ ...VAZIA, descritor: h?.d && h.d !== 'Não há.' ? h.d : '' }) }}>+ Nova questão {hab ? `para ${hab}` : ''}</button>}
      {msg && <p className="aviso">{msg}</p>}

      {q && <form className="cartao q-form" onSubmit={salvar}>
        <h3>{q.id ? 'Editar questão' : 'Nova questão'} · {rotuloAno(ano)} · {hab}</h3>
        <label className="campo-rotulo">Enunciado<textarea rows={4} value={q.enunciado} onChange={(e) => setQ({ ...q, enunciado: e.target.value })} required /></label>
        {q.alternativas.map((a, i) => (
          <label key={i} className="q-alt"><input type="radio" name="correta" checked={q.correta === i} onChange={() => setQ({ ...q, correta: i })} title="Correta" />
            <b>{LETRAS[i]})</b><input value={a} onChange={(e) => { const v = [...q.alternativas]; v[i] = e.target.value; setQ({ ...q, alternativas: v }) }} placeholder={i < 4 ? 'Obrigatória' : 'Opcional'} /></label>
        ))}
        {q.alternativas.length < 5 && <button type="button" className="link" onClick={() => setQ({ ...q, alternativas: [...q.alternativas, ''] })}>+ alternativa E</button>}
        <p className="dica">Marque a bolinha da alternativa correta.</p>
        <div className="linha form-cpf">
          <label className="campo-rotulo">Nível<select value={q.nivel} onChange={(e) => setQ({ ...q, nivel: e.target.value })}>{Object.entries(NIVEIS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label className="campo-rotulo">Descritor (opcional)<input value={q.descritor} onChange={(e) => setQ({ ...q, descritor: e.target.value })} /></label>
          <label className="campo-rotulo">Fonte (se não for autoral)<input value={q.fonte} onChange={(e) => setQ({ ...q, fonte: e.target.value })} placeholder="Ex.: SAEB 2019, item público" /></label>
        </div>
        <div className="linha"><button>Salvar questão</button><button type="button" className="link" onClick={() => setQ(null)}>Cancelar</button></div>
      </form>}

      {gestor && visiveis.some((x) => x.situacao !== 'aprovada') && <div className="linha"><button className="verde" onClick={aprovarTodas}>✓ Aprovar todas desta lista ({visiveis.filter((x) => x.situacao !== 'aprovada').length})</button></div>}
      <div className="q-lista">
        {visiveis.map((x) => (
          <div key={x.id} className="cartao q-item">
            <div className="q-cab"><b>{x.habilidade}</b> <span className="selo">{NIVEIS[x.nivel]}</span> <span className={'selo ' + (x.situacao === 'aprovada' ? 'ok' : 'alerta')}>{x.situacao === 'aprovada' ? 'Aprovada' : autonomo ? 'Minha questão' : 'Rascunho'}</span>{x.uso === 'pedagogico' && x.fonte && <span className="selo">Uso pedagógico</span>}{x.fonte && <small className="dica">Fonte: {x.fonte_link ? <a href={x.fonte_link} target="_blank" rel="noreferrer">{x.fonte}</a> : x.fonte}</small>}</div>
            {(() => { const hh = curr.find((k) => k.c === x.habilidade && k.a?.includes(x.ano)) || curr.find((k) => k.c === x.habilidade); const ds = x.descritor || (hh?.d && hh.d !== 'Não há.' ? hh.d : ''); return <div className="q-hab"><div><b>Habilidade {x.habilidade}:</b> {hh?.t || '—'}</div>{ds && <div><b>Descritor:</b> {ds}</div>}</div> })()}
            {!/^\/itens\/encceja-20/.test(x.imagem || '') && <p className="q-enun" style={{ whiteSpace: 'pre-line' }}>{x.enunciado}</p>}
            {x.imagem && <ImgQuestao className="q-img" src={x.imagem} />}
            <ol type="A" className="q-alts">{x.alternativas.map((a, i) => <li key={i} className={i === x.correta ? 'q-certa' : ''}>{a}</li>)}</ol>
            {x.resolucao && <details className="q-resol"><summary>Ver resolução</summary>{/^(https?:|\/)/.test(x.resolucao) ? <img className="q-img" src={x.resolucao} alt="Resolução" referrerPolicy="no-referrer" /> : <p style={{ whiteSpace: 'pre-line' }}>{x.resolucao}</p>}</details>}
            <div className="linha">
              {(x.situacao === 'rascunho' && x.autor_id === perfil.id || gestor) && <button className="link" onClick={() => editar(x)}>Editar</button>}
              {x.imagem && (x.situacao === 'rascunho' && x.autor_id === perfil.id || gestor) && <button className="link" onClick={() => setCorte(x)}>✂️ Recortar imagem</button>}
              {gestor && <button className={x.situacao === 'aprovada' ? 'link' : 'verde'} onClick={() => aprovar(x, x.situacao !== 'aprovada')}>{x.situacao === 'aprovada' ? 'Voltar para rascunho' : '✓ Aprovar'}</button>}
              {(x.situacao === 'rascunho' && x.autor_id === perfil.id || perfil.papel === 'admin') && <button className="link" onClick={() => excluir(x)}>Excluir</button>}
            </div>
          </div>
        ))}
        {corte && <RecorteImagem questao={corte} onFechar={() => setCorte(null)} onSalvo={(m) => { setLista((l) => l.map((y) => y.id === corte.id ? { ...y, ...m } : y)); setCorte(null); setMsg('Imagem recortada e salva.') }} />}
        {!visiveis.length && <p className="dica">Nenhuma questão {hab ? 'para esta habilidade' : `(${rotuloAno(ano)}) neste componente`} ainda.</p>}
      </div>
    </section>
  )
}
