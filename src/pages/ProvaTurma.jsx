import { MARCA_HTML } from '../lib/marca'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { carregarBncc } from '../lib/bncc'
import { TIPOS, letrasDe, gabaritoDe, pontosDe, pct, corPct, lerCartao, mapaDe, tempoDe, notaDe, valeDe, num } from '../lib/provas'
import { SoPlano } from '../lib/planos'
import NomeAluno from '../components/NomeAluno'
import DiarioDaProva from '../components/DiarioDaProva'

// Prova vinculada a uma turma: impressão, correção (manual e câmera) e resultados
export default function ProvaTurma() {
  const { id } = useParams()
  const [d, setD] = useState(null)
  const [aba, setAba] = useState('alunos')
  const [msg, setMsg] = useState('')

  async function carregar() {
    const { data: p, error } = await supabase.from('provas').select('*, turmas(id,nome,dono_id), componentes(codigo,nome)').eq('id', id).single()
    if (error) return setMsg('Prova não encontrada ou sem acesso.')
    const [pa, al, qs, outras] = await Promise.all([
      supabase.from('provas_alunos').select('*').eq('prova_id', id),
      supabase.from('alunos').select('id,nome,numero,ativo').eq('turma_id', p.turma_id).order('numero', { nullsFirst: false }).order('nome'),
      supabase.from('questoes').select('id,habilidade,descritor,correta,alternativas,adaptada,formato').in('id', p.questoes),
      supabase.from('provas').select('id,titulo,tipo,data,trimestre,questoes,criado_em,provas_alunos(aluno_id,acertos)').eq('turma_id', p.turma_id).eq('componente_id', p.componente_id),
    ])
    const qmap = Object.fromEntries((qs.data || []).map((q) => [q.id, q]))
    setD({ p, pa: pa.data || [], alunos: al.data || [], q: p.questoes.map((x) => qmap[x]).filter(Boolean), outras: outras.data || [] })
  }
  useEffect(() => { carregar() }, [id])

  if (!d) return <p>{msg || 'Carregando...'}</p>
  const { p, pa, alunos, q } = d
  const nome = Object.fromEntries(alunos.map((a) => [a.id, a]))
  const linhas = pa.map((x) => ({ ...x, aluno: nome[x.aluno_id] })).filter((x) => x.aluno).sort((a, b) => (a.aluno.numero ?? 999) - (b.aluno.numero ?? 999) || a.aluno.nome.localeCompare(b.aluno.nome))
  const corrigidos = linhas.filter((x) => x.corrigido_em).length
  const abertasPend = linhas.filter((x) => x.corrigido_em && x.ordem.some((o, i) => q[o - 1]?.formato === 'aberta' && x.respostas?.[i] == null)).length
  const semProva = alunos.filter((a) => a.ativo && !pa.some((x) => x.aluno_id === a.id)).length

  async function incluirNovos() { const { data, error } = await supabase.rpc('atualizar_alunos_prova', { p_prova: id }); setMsg(error ? 'Erro: ' + error.message : `${data} aluno(s) incluído(s).`); carregar() }
  async function alternarOnline() { const { error } = await supabase.from('provas').update({ online_aberta: !p.online_aberta }).eq('id', id); setMsg(error ? 'Erro: ' + error.message : ''); carregar() }
  function imprimirTiras() {
    const w = window.open('', '_blank'); if (!w) return
    const esc = (t) => String(t).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c])
    w.document.write(`<html><head><title>Códigos - ${esc(p.titulo)}</title><style>body{font-family:sans-serif}div{display:inline-block;width:46%;border:1px dashed #888;margin:4px;padding:10px;font-size:13px;vertical-align:top}b{font-size:18px;letter-spacing:2px}</style></head><body>${linhas.map((x) => `<div>${esc(x.aluno.nome)}<br>${esc(p.titulo)} · Turma ${esc(p.turmas?.nome || '')}<br>Acesse: ${location.origin}/responder<br>Código: <b>${esc(x.codigo)}</b></div>`).join('')}<script>print()</script>${MARCA_HTML}</body></html>`)
    w.document.close()
  }
  async function excluir() { if (!window.confirm('Excluir esta prova da turma, com as correções já lançadas?')) return; const { error } = await supabase.from('provas').delete().eq('id', id); if (error) return setMsg('Erro: ' + error.message); history.back() }

  return (
    <section>
      <Link className="voltar" to={'/turmas/' + p.turma_id}>‹ Voltar para a turma {p.turmas?.nome}</Link>
      <div className="topo-pagina">
        <h2>{p.titulo}</h2>
        <p className="dica">{TIPOS[p.tipo]}{p.trimestre ? ` · ${p.trimestre}º trimestre` : ''} · {p.componentes?.nome} · Turma {p.turmas?.nome} · {q.length} questões · vale {p.valor} pontos · {corrigidos} de {linhas.length} corrigidas{p.data ? ' · ' + new Date(p.data + 'T12:00').toLocaleDateString('pt-BR') : ''}</p>
        <div className="abas linha">{[['alunos', 'Alunos e impressão'], ['manual', 'Correção manual'], ['camera', '📷 Correção pela câmera'], ['resultados', 'Resultados']].map(([k, v]) => <button key={k} className={aba === k ? '' : 'link'} onClick={() => setAba(k)}>{v}</button>)}</div>
      </div>
      {msg && <p className="aviso">{msg}</p>}
      {abertasPend > 0 && <p className="aviso">✍️ {abertasPend} aluno(s) com questão aberta ainda sem a sua marcação (Certa, Parcial ou Errada). Marque na aba Correção manual: até lá, ela conta como zero.</p>}

      <DiarioDaProva p={p} versao={linhas.map((x) => x.corrigido_em).join()} />

      {aba === 'alunos' && <>
        <div className="linha">
          <a className="botao" href={`/provas/imprimir/${id}`} target="_blank" rel="noreferrer">🖨 Imprimir provas (uma por aluno)</a>
          <a className="botao" href={`/provas/imprimir/${id}?cartoes=1`} target="_blank" rel="noreferrer">🖨 Só os cartões-resposta</a>
          <a className="botao" href={`/provas/imprimir/${id}?gabarito=1`} target="_blank" rel="noreferrer">🖨 Gabarito por aluno</a>
          {semProva > 0 && <button onClick={incluirNovos}>Incluir {semProva} aluno(s) novo(s) da turma</button>}
          <button className="link" onClick={excluir}>Excluir prova da turma</button>
        </div>
        <div className="cartao">
          <h3>💻 Aplicação online</h3>
          <p className="dica">O aluno abre <b>{location.origin}/responder</b>, digita o próprio código e responde na tela. A correção e as estatísticas saem na hora. Cada código só pode enviar uma vez.</p>
          <div className="linha">
            <button onClick={alternarOnline}>{p.online_aberta ? '⏹ Encerrar prova online' : '▶ Liberar prova online'}</button>
            <span className={'selo ' + (p.online_aberta ? 'ok' : '')}>{p.online_aberta ? 'Liberada' : 'Fechada'}</span>
            <button className="link" onClick={imprimirTiras}>🖨 Tiras com os códigos dos alunos</button>
            <span className="dica">{linhas.filter((x) => x.online_enviado_em).length} de {linhas.length} enviaram online</span>
          </div>
        </div>
        <table className="em-cartoes"><thead><tr><th>Nº</th><th>Aluno</th><th>Código</th><th>Acertos</th><th>Nota (de {num(p.valor)})</th><th>% de acertos</th><th>Tempo total</th><th>Média entre respostas</th></tr></thead>
          <tbody>{linhas.map((x) => { const c = x.corrigido_em; return <tr key={x.id}><td>{x.aluno.numero}</td><td>{x.aluno.nome}{x.online_enviado_em ? ' 💻' : ''}</td><td data-r="Código"><code>{x.codigo}</code></td><td data-r="Acertos">{c ? `${Number(x.acertos).toLocaleString('pt-BR')}/${q.length}` : '—'}</td><td data-r="Nota"><b>{c ? num(notaDe(p, x)) : '—'}</b></td><td data-r="% de acertos" className={c ? corPct(pct(x.acertos, q.length)) : ''}>{c ? pct(x.acertos, q.length) + '%' : '—'}</td><td data-r="Tempo total">{tempoDe(x.tempo_total)}</td><td data-r="Média entre respostas">{tempoDe(x.tempo_entre)}</td></tr> })}</tbody></table>
        <p className="dica">Os tempos são registrados só quando o aluno responde online, a partir da primeira vez que ele abre a prova.</p>
        {!linhas.length && <p className="dica">A turma não tinha alunos ativos quando a prova foi vinculada. Cadastre os alunos e use "Incluir aluno(s) novo(s)".</p>}
      </>}
      {aba === 'manual' && <CorrecaoManual linhas={linhas} q={q} p={p} onSalvo={carregar} />}
      {aba === 'camera' && <CorrecaoCamera linhas={linhas} q={q} p={p} onSalvo={carregar} />}
      {aba === 'resultados' && <Resultados d={d} linhas={linhas} />}
    </section>
  )
}

const questaoDo = (x, q, i) => q[x.ordem[i] - 1]

function GradeRespostas({ x, q, p, resp, setResp }) {
  return (
    <div className="grade-resp">
      {x.ordem.map((_, i) => { const qq = questaoDo(x, q, i); return (
        <div key={i} className="gr-linha"><b>{i + 1}</b>{(qq?.alternativas || []).map((_, j) => (
          <button key={j} type="button" className={'gr-op' + (resp[i] === j ? ' marcada' : '')} onClick={() => { const v = [...resp]; v[i] = v[i] === j ? null : j; setResp(v) }}>{letrasDe(qq)[j]}</button>))}
        {qq?.formato === 'aberta' && <small className="dica">aberta: Certa, Parcial ou Errada</small>}
        {qq?.formato === 'aberta' && x.textos?.[i] && <p className="gr-texto">{x.textos[i]}</p>}</div>) })}
    </div>
  )
}

async function gravar(x, resp) {
  const r = Array.from({ length: x.ordem.length }, (_, i) => (resp[i] ?? null))
  return supabase.rpc('corrigir_prova', { p_id: x.id, p_respostas: r })
}

function CorrecaoManual({ linhas, q, p, onSalvo }) {
  const [sel, setSel] = useState(null)
  const [resp, setResp] = useState([])
  const [msg, setMsg] = useState('')
  // No celular, as respostas abrem logo abaixo do nome do aluno
  const [estreito, setEstreito] = useState(() => window.matchMedia('(max-width: 640px)').matches)
  useEffect(() => { const m = window.matchMedia('(max-width: 640px)'); const f = () => setEstreito(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])
  useEffect(() => { if (estreito && sel) document.getElementById('aluno-' + sel.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }, [estreito, sel?.id])
  // respostas guardadas apontam para o banco; a grade trabalha na ordem da prova do aluno
  const abrir = (x) => { setSel(x); setResp((x.respostas || []).map((r, i) => (r == null ? null : mapaDe(x, questaoDo(x, q, i)).indexOf(r)))); setMsg('') }
  async function salvar() {
    const { data, error } = await gravar(sel, resp)
    if (error) return setMsg('Erro: ' + error.message)
    setMsg(`${sel.aluno.nome}: ${data} acerto(s).`); await onSalvo()
    const i = linhas.findIndex((l) => l.id === sel.id); const prox = linhas[i + 1]; if (prox) abrir(prox); else setSel(null)
  }
  const cartao = sel && <div className="cartao"><h3>{sel.aluno.nome} · {sel.codigo}</h3><GradeRespostas x={sel} q={q} p={p} resp={resp} setResp={setResp} /><div className="linha"><button className="verde" onClick={salvar}>✓ Corrigir e ir para o próximo</button></div></div>
  return (
    <div className="duas">
      <div><p className="dica">Escolha o aluno e marque a alternativa que ele assinalou em cada questão (na ordem da prova dele). Nas questões abertas, marque C (certa), P (parcial, meio ponto) ou E (errada).</p>
        <ul className="lista-alunos">{linhas.map((x) => <li key={x.id} id={'aluno-' + x.id}><button className={sel?.id === x.id ? '' : 'link'} onClick={() => abrir(x)}>{x.aluno.numero}. {x.aluno.nome} {x.corrigido_em ? `✓ ${x.acertos}` : ''}</button>{estreito && sel?.id === x.id && <>{cartao}{msg && <p className="aviso">{msg}</p>}</>}</li>)}</ul></div>
      <div>{!estreito && cartao}
        {msg && (!estreito || !sel) && <p className="aviso">{msg}</p>}</div>
    </div>
  )
}

function CorrecaoCamera({ linhas, q, p, onSalvo }) {
  const video = useRef(null); const canvas = useRef(null)
  const [ativa, setAtiva] = useState(false)
  const [lido, setLido] = useState(null)
  const [resp, setResp] = useState([])
  const [msg, setMsg] = useState('Aponte a câmera para o cartão-resposta, com os 4 quadrados pretos visíveis e boa luz.')
  const lidoRef = useRef(null)

  // Lê um quadro da câmera ou uma foto
  function processar(fonte, W, H, jsQR, maximo) {
    const esc = Math.min(1, maximo / Math.max(W, H))
    const c = canvas.current; c.width = W * esc; c.height = H * esc
    const ctx = c.getContext('2d', { willReadFrequently: true }); ctx.drawImage(fonte, 0, 0, c.width, c.height)
    const img = ctx.getImageData(0, 0, c.width, c.height)
    const cod = jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' })
    if (!cod) return false
    // Folha de teste: mostra o que foi lido, sem gravar nada
    if (cod.data === 'DUCAI-TESTE') {
      const r = lerCartao(img, jsQR, Array(10).fill(4))
      if (r?.erro) setMsg(r.erro)
      else if (r) { setMsg(`Folha de teste lida: ${r.respostas.map((v, i) => `${i + 1}${v == null ? '–' : 'ABCD'[v]}`).join(' ')}. Compare com o que você pintou (nada é gravado).`); if (navigator.vibrate) navigator.vibrate(150) }
      return true
    }
    const x = linhas.find((l) => 'DUCAI-' + l.codigo === cod.data)
    if (!x) { setMsg(cod.data.startsWith('DUCAI-') ? 'Este cartão é de outra prova ou turma.' : 'QR Code não é da DUCAI.'); return true }
    const r = lerCartao(img, jsQR, x.ordem.map((_, i) => questaoDo(x, q, i)?.alternativas.length || 4))
    if (r?.erro) setMsg(r.erro)
    else if (r) { lidoRef.current = x; setLido({ x, duvidas: r.duvidas }); setResp(r.respostas); setMsg(`Lido: ${x.aluno.nome}. Confira e toque em Corrigir.`); if (navigator.vibrate) navigator.vibrate(150) }
    return true
  }
  async function lerFoto(e) {
    const arq = e.target.files?.[0]; e.target.value = ''
    if (!arq) return
    setAtiva(false); lidoRef.current = null; setLido(null)
    try {
      const jsQR = (await import('jsqr')).default
      const foto = await createImageBitmap(arq)
      if (!processar(foto, foto.width, foto.height, jsQR, 2000)) setMsg('Não achei o QR Code na foto. Fotografe o cartão inteiro, de cima e com boa luz.')
    } catch (er) { setMsg('Não foi possível ler a foto: ' + er.message) }
  }

  useEffect(() => {
    if (!ativa) return
    let parar = false; let stream; let jsQR
    ;(async () => {
      try {
        jsQR = (await import('jsqr')).default
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } } })
        video.current.srcObject = stream; await video.current.play()
      } catch (e) { setMsg('Não foi possível abrir a câmera: ' + e.message); setAtiva(false); return }
      const passo = () => {
        if (parar) return
        if (!lidoRef.current && video.current?.videoWidth) processar(video.current, video.current.videoWidth, video.current.videoHeight, jsQR, 1600)
        setTimeout(passo, 350)
      }
      passo()
    })()
    return () => { parar = true; stream?.getTracks().forEach((t) => t.stop()) }
  }, [ativa])

  async function salvar() {
    const { data, error } = await gravar(lido.x, resp)
    if (error) return setMsg('Erro: ' + error.message)
    setMsg(`✓ ${lido.x.aluno.nome}: ${data} de ${lido.x.ordem.length}. Aponte para o próximo cartão.`)
    lidoRef.current = null; setLido(null); onSalvo()
  }
  const descartar = () => { lidoRef.current = null; setLido(null); setMsg('Aponte para o cartão novamente.') }
  const faltam = linhas.filter((l) => !l.corrigido_em).length

  return (
    <div>
      <p className="dica">Funciona no navegador do celular, sem aplicativo e sem custo. A leitura é feita no próprio aparelho. Faltam {faltam} aluno(s).</p>
      <div className="linha">
        {!ativa ? <button className="verde" onClick={() => setAtiva(true)}>📷 Abrir câmera</button> : <button className="link" onClick={() => setAtiva(false)}>Fechar câmera</button>}
        <label className="botao-arquivo">🖼 Ler de uma foto<input type="file" accept="image/*" capture="environment" hidden onChange={lerFoto} /></label>
        <a className="botao" href="/folha-teste-camera.pdf" target="_blank" rel="noreferrer">🖨 Folha de teste</a>
      </div>
      <p className="aviso">{msg}</p>
      <div className="camera"><video ref={video} playsInline muted style={{ display: ativa && !lido ? 'block' : 'none' }} /><canvas ref={canvas} style={{ display: lido ? 'block' : 'none' }} /></div>
      {lido && <div className="cartao">
        <h3>{lido.x.aluno.nome} · {lido.x.codigo}</h3>
        {lido.duvidas.length > 0 && <p className="aviso">Marcação dupla ou duvidosa na(s) questão(ões) {lido.duvidas.map((i) => i + 1).join(', ')}: confira (fica sem resposta).</p>}
        <GradeRespostas x={lido.x} q={q} p={p} resp={resp} setResp={setResp} />
        <div className="linha"><button className="verde" onClick={salvar}>✓ Corrigir</button><button className="link" onClick={descartar}>Ler de novo</button></div>
      </div>}
    </div>
  )
}

function Resultados({ d, linhas }) {
  const { p, q, outras, alunos } = d
  const [curr, setCurr] = useState([])
  useEffect(() => { carregarBncc(p.componentes.codigo).then(setCurr) }, [])
  const feitos = linhas.filter((x) => x.corrigido_em)
  const n = q.length
  const stats = useMemo(() => {
    const porQ = q.map(() => ({ certo: 0, tot: 0, alt: [0, 0, 0, 0, 0], branco: 0 }))
    for (const x of feitos) x.ordem.forEach((o, i) => { const s = porQ[o - 1]; if (!s) return; s.tot++; const r = x.respostas?.[i]; if (r == null) s.branco++; else s.alt[r]++; s.certo += pontosDe(q[o - 1], r) })
    const porH = {}
    q.forEach((qq, k) => { const h = (porH[qq.habilidade] ||= { certo: 0, tot: 0, qs: [] }); h.certo += porQ[k].certo; h.tot += porQ[k].tot; h.qs.push(k + 1) })
    return { porQ, porH }
  }, [d])
  if (!feitos.length) return <p className="dica">Nenhuma prova corrigida ainda.</p>
  const notas = feitos.map((x) => pct(x.acertos, n)).sort((a, b) => a - b)
  const media = Math.round(notas.reduce((s, v) => s + v, 0) / notas.length)
  const mediana = notas[Math.floor(notas.length / 2)]
  const acima = notas.filter((v) => v >= 60).length
  const hab = (c) => curr.find((h) => h.c === c)?.t || ''
  const descDe = (qq) => { const d = qq.descritor || curr.find((h) => h.c === qq.habilidade)?.d; return d && d !== 'Não há.' ? d : 'Sem descritor' }
  const porD = {}
  q.forEach((qq, k) => { const g = (porD[descDe(qq)] ||= { certo: 0, tot: 0, qs: [] }); g.certo += stats.porQ[k].certo; g.tot += stats.porQ[k].tot; g.qs.push(k + 1) })
  const porAluno = linhas.filter((x) => x.corrigido_em)
  // Acerto de um aluno nas questões de um grupo (habilidade ou descritor): qs traz a numeração da prova montada
  const doAluno = (x, qs) => pct(qs.reduce((s, k) => { const i = x.ordem.indexOf(k); return i < 0 ? s : s + pontosDe(q[k - 1], x.respostas?.[i]) }, 0), qs.length)
  const cruzar = (titulo, grupos) => { const cols = Object.entries(grupos); const sigla = (c, j) => (c.length > 14 ? `${titulo[0].toUpperCase()}${j + 1}` : c); return <>
    <h4>Acerto de cada aluno por {titulo}</h4>
    <div className="rolagem"><table className="tab-res cruzada"><thead><tr><th>Aluno</th>{cols.map(([c], j) => <th key={c} title={c}>{sigla(c, j)}</th>)}</tr></thead>
      <tbody>{porAluno.map((x) => <tr key={x.id}><td>{x.aluno.numero}. {x.aluno.nome}</td>{cols.map(([c, g]) => { const v = doAluno(x, g.qs); return <td key={c} className={corPct(v)}>{v}%</td> })}</tr>)}</tbody></table></div>
    {cols.some(([c]) => c.length > 14) && <table className="tab-res legenda"><thead><tr><th>Sigla</th><th>{titulo[0].toUpperCase() + titulo.slice(1)}</th></tr></thead>
      <tbody>{cols.map(([c], j) => <tr key={c}><td>{sigla(c, j)}</td><td>{c}</td></tr>)}</tbody></table>}
  </> }
  const media1 = (v) => (v.length ? v.reduce((s, y) => s + Number(y), 0) / v.length : null)
  const notaMedia = media1(porAluno.map((x) => notaDe(p, x)))
  const comTempo = porAluno.filter((x) => x.tempo_total != null)
  const ranking = (um, varios, grupos, rotulo) => {
    const l = Object.entries(grupos).map(([c, g]) => ({ c, qs: g.qs, v: pct(g.certo, g.tot) })).sort((a, b) => b.v - a.v || a.c.localeCompare(b.c))
    const nomes = (v) => l.filter((x) => x.v === v).map((x) => x.c).join(', ')
    return <>
      <h3>{varios[0].toUpperCase() + varios.slice(1)}: ranking de acertos da turma</h3>
      {l.length > 1 && (l[0].v === l.at(-1).v ? <p>Todas as {varios === 'descritores' ? 'questões por descritor' : varios} tiveram {l[0].v}% de acerto.</p>
        : <p>✅ Mais acertos: <b>{nomes(l[0].v)}</b> ({l[0].v}%). ⚠️ Menos acertos: <b>{nomes(l.at(-1).v)}</b> ({l.at(-1).v}%).</p>)}
      <table className="tab-res ranking em-cartoes"><thead><tr><th>Posição</th><th>{um[0].toUpperCase() + um.slice(1)}</th><th>Questões</th><th>Acerto da turma</th></tr></thead>
        <tbody>{l.map((x) => <tr key={x.c}><td>{l.findIndex((y) => y.v === x.v) + 1}º</td><td>{rotulo(x.c)}</td><td>{x.qs.join(', ')}</td><td><div className="barra"><span className={corPct(x.v)} style={{ width: x.v + '%' }} /></div>{x.v}%</td></tr>)}</tbody></table>
    </>
  }
  const letras = [...'ABCDE'].slice(0, Math.max(...q.map((x) => x.alternativas.length)))
  const imprimir = () => { document.body.classList.add('imprimindo-relatorio'); addEventListener('afterprint', () => document.body.classList.remove('imprimindo-relatorio'), { once: true }); window.print() }
  const seq = [...outras].filter((o) => o.provas_alunos.some((x) => x.acertos != null)).sort((a, b) => (a.data || a.criado_em).localeCompare(b.data || b.criado_em))
  const diag = seq.find((o) => o.tipo === 'diagnostica')
  const pOf = (o, aid) => { const x = o.provas_alunos.find((y) => y.aluno_id === aid); return x?.acertos != null ? pct(x.acertos, o.questoes.length) : null }
  const mOf = (o) => { const v = o.provas_alunos.filter((x) => x.acertos != null).map((x) => pct(x.acertos, o.questoes.length)); return v.length ? Math.round(v.reduce((s, y) => s + y, 0) / v.length) : null }

  return (
    <div className="resultados">
      <div className="nao-imprimir"><button onClick={imprimir}>🖨 Imprimir relatório / salvar em PDF</button></div>
      <div className="so-imprimir"><h2>Relatório da avaliação · {p.titulo}</h2><p>{TIPOS[p.tipo]} · {p.componentes?.nome} · Turma {p.turmas?.nome} · {q.length} questões · vale {num(p.valor)} pontos · emitido em {new Date().toLocaleDateString('pt-BR')}</p></div>
      <div className="cartao bloco-res">
        <h3>Resumo da turma</h3>
        <table className="tab-res resumo"><thead><tr><th>Indicador</th><th>Resultado</th></tr></thead><tbody>
          <tr><td>Provas corrigidas</td><td>{feitos.length} de {linhas.length}</td></tr>
          <tr><td>Nota média (de {num(p.valor)})</td><td>{num(Math.round(notaMedia * 10) / 10)}</td></tr>
          <tr><td>Média de acertos</td><td className={corPct(media)}>{media}%</td></tr>
          <tr><td>Mediana de acertos</td><td>{mediana}%</td></tr>
          <tr><td>Alunos com 60% ou mais</td><td>{acima} de {feitos.length}</td></tr>
          {comTempo.length > 0 && <tr><td>Tempo médio (online)</td><td>{tempoDe(Math.round(media1(comTempo.map((x) => x.tempo_total))))}</td></tr>}
        </tbody></table>
        <p className="dica">Referência de 60%: média de aprovação do Regimento Comum das Escolas de Guarapari.</p>
      </div>

      <div className="cartao bloco-res">
        <h3>Alunos: notas e tempos</h3>
        <table className="tab-res em-cartoes"><thead><tr><th>Aluno</th><th>Acertos</th><th>% de acertos</th><th>Nota</th><th>Tempo total</th><th>Média entre respostas</th></tr></thead>
          <tbody>{porAluno.map((x) => <tr key={x.id}><td>{x.aluno.numero}. <NomeAluno id={x.aluno.id} nome={x.aluno.nome} /></td><td>{num(x.acertos)}/{n}</td><td className={corPct(pct(x.acertos, n))}>{pct(x.acertos, n)}%</td><td><b>{num(notaDe(p, x))}</b></td><td>{tempoDe(x.tempo_total)}</td><td>{tempoDe(x.tempo_entre)}</td></tr>)}</tbody></table>
      </div>

      <div className="cartao bloco-res">
        <h3>Questões: acertos e marcações</h3>
        <p className="dica">Numeração e letras da prova montada. A coluna da resposta certa aparece em destaque.</p>
        <table className="tab-res em-cartoes"><thead><tr><th>Questão</th><th>Habilidade</th><th>Vale</th><th>Gabarito</th><th>Acerto</th>{letras.map((l) => <th key={l}>Marcou {l}</th>)}<th>Em branco</th></tr></thead>
          <tbody>{stats.porQ.map((s, k) => <tr key={k}><td>{k + 1}ª questão{q[k].adaptada && <span className="selo alerta">ADAPTADA</span>}</td><td>{q[k].habilidade || 'sem código'}</td><td>{num(valeDe(p, q[k].id))}</td><td>{gabaritoDe(q[k])}</td><td className={corPct(pct(s.certo, s.tot))}>{pct(s.certo, s.tot)}%</td>
            {letras.map((l, j) => <td key={l} className={j === q[k].correta && q[k].formato !== 'aberta' ? 'certa' : ''}>{j >= q[k].alternativas.length ? '—' : q[k].formato === 'vf' || q[k].formato === 'aberta' ? `${letrasDe(q[k])[j]}: ${s.alt[j]}` : s.alt[j]}</td>)}<td>{s.branco}</td></tr>)}</tbody></table>
      </div>

      <SoPlano recurso="resultado_habilidade">
      <div className="cartao bloco-res">
        {ranking('habilidade', 'habilidades', stats.porH, (c) => <><b>{c}</b> <small className="dica">{hab(c).slice(0, 120)}</small></>)}
        {cruzar('habilidade', stats.porH)}
        {p.turmas?.dono_id && <p className="nao-imprimir"><Link className="acao-rapida azul" to={`/aprendizagem?turma=${p.turma_id}&comp=${p.componente_id}&aba=recomposicao`}><span>🧭</span>Ver quem precisa de retomada</Link></p>}
      </div>
      <div className="cartao bloco-res">
        {ranking('descritor', 'descritores', porD, (c) => c)}
        {cruzar('descritor', porD)}
      </div>
      <div className="cartao bloco-res"><CompararTurmas p={p} q={q} descDe={descDe} /></div>
      </SoPlano>

      <div className="cartao bloco-res">
        <h3>Evolução da turma {diag ? 'desde a diagnóstica' : ''}</h3>
        {!diag && <p className="dica">Ainda não há diagnóstica corrigida desta turma neste componente. Quando houver, a evolução aparece aqui.</p>}
        {(seq.length > 1 || diag) && <div className="rolagem"><table className="tab-res cruzada"><thead><tr><th>Aluno</th>{seq.map((o) => <th key={o.id} className={o.id === p.id ? 'atual' : ''}>{TIPOS[o.tipo]}<br /><small>{o.titulo.slice(0, 28)}</small></th>)}{diag && <th>Evolução</th>}</tr></thead>
          <tbody>
          {alunos.filter((a) => a.ativo).map((a) => { const vs = seq.map((o) => pOf(o, a.id)); const ini = diag ? pOf(diag, a.id) : null; const fim = pOf(p.id === diag?.id ? seq.at(-1) : seq.find((o) => o.id === p.id), a.id); return (
            <tr key={a.id}><td>{a.numero}. <NomeAluno id={a.id} nome={a.nome} /></td>{vs.map((v, k) => <td key={k} className={v == null ? '' : corPct(v)}>{v == null ? '—' : v + '%'}</td>)}{diag && <td>{ini != null && fim != null ? `${fim - ini >= 0 ? '+' : ''}${fim - ini} p.p.` : '—'}</td>}</tr>) })}
          <tr className="total"><td>Média da turma</td>{seq.map((o) => { const v = mOf(o); return <td key={o.id}>{v == null ? '—' : v + '%'}</td> })}{diag && <td>{(() => { const a = mOf(diag), b = mOf(p.id === diag.id ? seq.at(-1) : seq.find((o) => o.id === p.id)); return a != null && b != null ? `${b - a >= 0 ? '+' : ''}${b - a} p.p.` : '—' })()}</td>}</tr>
          </tbody></table></div>}
      </div>
    </div>
  )
}

// Turmas que fizeram a mesma prova (cópias do mesmo modelo): só aparecem as que a pessoa já pode ver
function CompararTurmas({ p, q, descDe }) {
  const [d, setD] = useState(null)
  useEffect(() => {
    if (!p.modelo_id) return
    ;(async () => {
      const { data: provas } = await supabase.from('provas').select('id,valor,questoes,turmas(nome),provas_alunos(acertos,nota,respostas,ordem,corrigido_em)').eq('modelo_id', p.modelo_id)
      const qm = Object.fromEntries(q.map((x) => [x.id, x]))
      const faltam = [...new Set((provas || []).flatMap((x) => x.questoes))].filter((id) => !qm[id])
      if (faltam.length) for (const x of (await supabase.from('questoes').select('id,habilidade,descritor,correta,formato').in('id', faltam)).data || []) qm[x.id] = x
      setD({ provas: provas || [], qm })
    })()
  }, [p.id])
  if (!d) return null
  const turmas = d.provas.map((pr) => {
    const feitos = pr.provas_alunos.filter((x) => x.corrigido_em); const h = {}; const ds = {}
    for (const x of feitos) x.ordem.forEach((o, i) => {
      const qq = d.qm[pr.questoes[o - 1]]; if (!qq) return
      for (const [mapa, k] of [[h, qq.habilidade || 'sem código'], [ds, descDe(qq)]]) { const g = (mapa[k] ||= { certo: 0, tot: 0 }); g.certo += pontosDe(qq, x.respostas?.[i]); g.tot++ }
    })
    const media = (f) => feitos.reduce((t, x) => t + f(x), 0) / feitos.length
    return { id: pr.id, nome: pr.turmas?.nome, n: feitos.length, nota: feitos.length ? media((x) => notaDe(pr, x)) : null, ac: feitos.length ? Math.round(media((x) => pct(x.acertos, pr.questoes.length))) : null, h, ds }
  }).filter((t) => t.n).sort((a, b) => b.ac - a.ac || (a.nome || '').localeCompare(b.nome || ''))
  if (turmas.length < 2) return <><h3>Comparação entre turmas</h3><p className="dica">Quando outra turma fizer esta mesma prova e for corrigida, a comparação aparece aqui.</p></>
  const tabela = (titulo, campo) => <div className="rolagem"><table className="tab-res cruzada"><thead><tr><th>{titulo}</th>{turmas.map((t) => <th key={t.id}>{t.nome}</th>)}</tr></thead>
    <tbody>{[...new Set(turmas.flatMap((t) => Object.keys(t[campo])))].sort().map((k) => <tr key={k}><td>{k}</td>{turmas.map((t) => { const g = t[campo][k]; const v = g ? pct(g.certo, g.tot) : null; return <td key={t.id} className={v == null ? '' : corPct(v)}>{v == null ? '—' : v + '%'}</td> })}</tr>)}</tbody></table></div>
  return <>
    <h3>Comparação entre turmas</h3>
    <table className="tab-res em-cartoes"><thead><tr><th>Posição</th><th>Turma</th><th>Corrigidas</th><th>% de acertos</th><th>Nota média</th></tr></thead>
      <tbody>{turmas.map((t, i) => <tr key={t.id} className={t.id === p.id ? 'atual' : ''}><td>{i + 1}º</td><td>{t.nome}</td><td>{t.n}</td><td className={corPct(t.ac)}>{t.ac}%</td><td>{num(Math.round(t.nota * 10) / 10)}</td></tr>)}</tbody></table>
    {tabela('Habilidade', 'h')}
    {tabela('Descritor', 'ds')}
  </>
}
