import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { rotuloAno } from '../lib/ano'
import UfCidade from '../components/UfCidade'

// Rede DUCAI: comunidade de professores e materiais compartilhados. Tudo passa pelas funções com_* (migration 0342).
const TIPOS = { conversa: 'Conversa', pergunta: 'Pergunta', relato: 'Relato de prática', material: 'Material' }
const MATERIAL = { atividade: 'Atividade da DUCAI Sala', semanal: 'Plano de aula', trimestral: 'Plano trimestral' }
const RELATO = { contexto: 'Contexto', etapa: 'Etapa ou ano', problema: 'Situação-problema', estrategia: 'Estratégia', aplicacao: 'Como foi aplicada', resultado: 'Resultado percebido', evidencia: 'Evidências', aprendizado: 'O que aprendi', material: 'Materiais usados' }
const CAMPOS_PLANO = { conteudos: 'Conteúdos', objetivos: 'Objetivos', metodologia: 'Metodologia', atividades: 'Atividades', recursos: 'Recursos', avaliacao: 'Avaliação' }
const MOTIVOS = { estudante: 'Expõe um estudante', ofensa: 'Ofensa ou ataque pessoal', discriminacao: 'Discriminação', propaganda: 'Propaganda', autoral: 'Cópia sem autorização', outro: 'Outro' }
const OCULTAVEIS = { foto: 'Foto', local: 'Estado e cidade', formacao: 'Formação', atuacao: 'Disciplinas e etapas', interesses: 'Interesses', lattes: 'Currículo Lattes' }
const ETAPAS = ['Educação Infantil', 'Anos iniciais', 'Anos finais', 'Ensino Médio', 'EJA']
const quando = (v) => new Date(v).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
const rpc = (n, p) => supabase.rpc(n, p)

export default function Comunidade() {
  const { id } = useParams()
  const { perfil } = useSessao()
  const [meu, setMeu] = useState(null)
  const [aba, setAba] = useState('mural')
  const [msg, setMsg] = useState('')
  const lerMeu = () => rpc('com_meu').then(({ data, error }) => { if (error) setMsg('Não foi possível abrir a Rede DUCAI. Atualize a página.'); else setMeu(data) })
  useEffect(() => { lerMeu() }, [])
  // Executa uma função e mostra o erro do banco, já em português
  const fazer = async (nome, p) => { setMsg(''); const { data, error } = await rpc(nome, p); if (error) setMsg(error.message); return !error && (data ?? true) }
  if (!meu) return <section className="rede"><h2>Rede DUCAI</h2><p className={msg ? 'aviso' : ''}>{msg || 'Carregando...'}</p></section>
  const admin = perfil.papel === 'admin'
  const entrou = !!meu.perfil
  const abas = [['mural', 'Mural'], ['materiais', 'Materiais'], ['comunidades', 'Comunidades'], ['pessoas', 'Pessoas'], ['perfil', 'Meu perfil'], ...(admin ? [['moderacao', 'Moderação']] : [])]
  return (
    <section className="rede">
      <h2>Rede DUCAI</h2>
      <p className="dica">Espaço de troca entre professores: conversas, perguntas, relatos e materiais. A participação é opcional.</p>
      {msg && <p className="aviso" role="alert">{msg}</p>}
      {!entrou ? <>
        {!meu.liberado ? <p className="aviso">A sua conta ainda não foi liberada.</p> : <Perfil meu={meu} novo fazer={fazer} depois={lerMeu} />}
      </> : meu.perfil.suspenso_em ? <p className="aviso">A sua participação está suspensa: {meu.perfil.suspenso_motivo}</p>
        : id ? <Publicacao id={id} fazer={fazer} />
        : <>
          <div className="abas">{abas.map(([k, n]) => <button key={k} className={aba === k ? '' : 'link'} onClick={() => { setAba(k); setMsg('') }}>{n}</button>)}</div>
          {aba === 'mural' && <Mural fazer={fazer} />}
          {aba === 'materiais' && <><p><Link to="/biblioteca">Abrir a Biblioteca de materiais (por disciplina e ano ou série, com PDF)</Link></p><Mural fazer={fazer} tipoFixo="material" /></>}
          {aba === 'comunidades' && <Comunidades fazer={fazer} />}
          {aba === 'pessoas' && <Pessoas fazer={fazer} meu={meu} depois={lerMeu} />}
          {aba === 'perfil' && <Perfil meu={meu} fazer={fazer} depois={lerMeu} />}
          {aba === 'moderacao' && admin && <Moderacao fazer={fazer} />}
        </>}
    </section>
  )
}

function Perfil({ meu, novo, fazer, depois }) {
  const c = meu.perfil || { nome: meu.sugestao?.nome || '', componentes: meu.sugestao?.componentes || [], etapas: [], ocultos: [] }
  const [f, setF] = useState({ ...c, uf: c.uf || 'ES', municipio: c.municipio || '', disc: (c.componentes || []).join(', ') })
  const [aceito, setAceito] = useState(false)
  const [salvo, setSalvo] = useState(false)
  const set = (k) => (e) => { setSalvo(false); setF({ ...f, [k]: e.target.value }) }
  const marca = (k, v) => setF({ ...f, [k]: f[k].includes(v) ? f[k].filter((x) => x !== v) : [...f[k], v] })
  async function salvar(e) {
    e.preventDefault()
    const p = { ...f, componentes: f.disc.split(',').map((x) => x.trim()).filter(Boolean) }
    if (await fazer('com_salvar_perfil', { p, p_aceito: aceito })) { setSalvo(true); depois() }
  }
  async function sair() {
    if (window.confirm('Sair da Rede DUCAI apaga o seu perfil, as publicações, os materiais compartilhados e as respostas. Continuar?') && await fazer('com_sair')) depois()
  }
  const campo = (k, rotulo, max) => <label className="campo">{rotulo}<input value={f[k] || ''} maxLength={max} onChange={set(k)} /></label>
  return (
    <form className="cartao" onSubmit={salvar}>
      {novo && <><h3>Entrar na Rede DUCAI</h3>
        <p><b>Regras de convivência</b></p>
        <ul>
          <li>Nunca publique nome, foto, nota, laudo ou qualquer dado que identifique um estudante.</li>
          <li>Não publique CPF, telefone ou endereço, seus ou de outras pessoas.</li>
          <li>Respeite os colegas. Não há lugar para ofensa nem discriminação.</li>
          <li>Publique só o que é seu ou o que você tem autorização para compartilhar.</li>
          <li>Sem propaganda. O que for denunciado pode ser retirado, e a participação, suspensa.</li>
        </ul></>}
      <label className="campo">Nome que os colegas vão ver<input value={f.nome} required minLength={3} maxLength={80} onChange={set('nome')} /></label>
      <label className="campo">Apresentação<textarea rows={2} maxLength={600} value={f.apresentacao || ''} onChange={set('apresentacao')} /></label>
      <div className="linha"><UfCidade opcional uf={f.uf} cidade={f.municipio} onChange={(uf, municipio) => setF((x) => ({ ...x, uf, municipio }))} /></div>
      {campo('formacao', 'Formação', 300)}
      {campo('disc', 'Disciplinas (separe por vírgula)', 300)}
      <div className="linha">{ETAPAS.map((x) => <label key={x}><input type="checkbox" checked={f.etapas.includes(x)} onChange={() => marca('etapas', x)} /> {x}</label>)}</div>
      {campo('interesses', 'Interesses', 200)}
      {campo('lattes', 'Link do Currículo Lattes (opcional)', 100)}
      <fieldset><legend>Não mostrar aos colegas</legend><div className="linha">{Object.entries(OCULTAVEIS).map(([k, n]) => <label key={k}><input type="checkbox" checked={f.ocultos.includes(k)} onChange={() => marca('ocultos', k)} /> {n}</label>)}</div></fieldset>
      {novo && <label><input type="checkbox" checked={aceito} onChange={(e) => setAceito(e.target.checked)} /> Li e aceito as regras de convivência.</label>}
      <div className="linha"><button disabled={novo && !aceito}>{novo ? 'Entrar' : 'Salvar'}</button>{!novo && <button type="button" className="link" onClick={sair}>Sair da Rede DUCAI</button>}{salvo && <span className="dica">Salvo.</span>}</div>
    </form>
  )
}
const vazio = { tipo: 'conversa', titulo: '', texto: '', relato: {}, comunidade_id: '' }
function Editor({ inicial, comunidades, fazer, depois, cancelar }) {
  const [f, setF] = useState(inicial)
  async function publicar(e) {
    e.preventDefault()
    const v = await fazer('com_publicar', { p_id: f.id || null, p_tipo: f.tipo, p_comunidade: f.comunidade_id || null, p_titulo: f.titulo, p_texto: f.texto, p_relato: f.tipo === 'relato' ? f.relato : null })
    if (v) depois(v)
  }
  return (
    <form className="cartao" onSubmit={publicar}>
      <div className="linha">
        {!f.id && <label className="campo">Tipo<select value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value })}>{['conversa', 'pergunta', 'relato'].map((k) => <option key={k} value={k}>{TIPOS[k]}</option>)}</select></label>}
        <label className="campo">Comunidade<select value={f.comunidade_id || ''} onChange={(e) => setF({ ...f, comunidade_id: e.target.value })}><option value="">Todas (mural geral)</option>{comunidades.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></label>
      </div>
      {f.tipo !== 'conversa' && <label className="campo">{f.tipo === 'relato' ? 'Tema' : 'Pergunta'}<input value={f.titulo || ''} required maxLength={140} onChange={(e) => setF({ ...f, titulo: e.target.value })} /></label>}
      {f.tipo === 'relato' ? Object.entries(RELATO).map(([k, n]) => <label key={k} className="campo">{n}{['contexto', 'estrategia', 'resultado'].includes(k) ? '' : ' (opcional)'}<textarea rows={2} maxLength={1500} value={f.relato[k] || ''} onChange={(e) => setF({ ...f, relato: { ...f.relato, [k]: e.target.value } })} /></label>)
        : <label className="campo">{f.tipo === 'pergunta' ? 'Detalhes (opcional)' : 'Texto'}<textarea rows={4} maxLength={5000} value={f.texto} onChange={(e) => setF({ ...f, texto: e.target.value })} /></label>}
      <div className="linha"><button>{f.id ? 'Salvar' : 'Publicar'}</button><button type="button" className="link" onClick={cancelar}>Cancelar</button></div>
    </form>
  )
}

function Mural({ fazer, tipoFixo, comunidade, autor }) {
  const nav = useNavigate()
  const [lista, setLista] = useState(null)
  const [comunidades, setComunidades] = useState([])
  const [f, setF] = useState({ onde: 'todas', tipo: tipoFixo || '', busca: '' })
  const [novo, setNovo] = useState(false)
  const [fim, setFim] = useState(true)
  const ler = async (antes) => {
    const d = await fazer('com_feed', { p_onde: f.onde, p_tipo: f.tipo || null, p_comunidade: comunidade || null, p_autor: autor || null, p_busca: f.busca.trim() || null, p_antes: antes || null })
    if (!d) return setLista((l) => l || [])
    setFim(d.length < 20); setLista((l) => (antes ? [...l, ...d] : d))
  }
  useEffect(() => { const t = setTimeout(() => ler(), 300); return () => clearTimeout(t) }, [f, tipoFixo, comunidade, autor])
  useEffect(() => { setF((x) => ({ ...x, tipo: tipoFixo || '' })) }, [tipoFixo])
  useEffect(() => { rpc('com_lista_comunidades').then(({ data }) => setComunidades(data || [])) }, [])
  return (
    <>
      <div className="linha">
        <input type="search" placeholder="Buscar" aria-label="Buscar" value={f.busca} onChange={(e) => setF({ ...f, busca: e.target.value })} />
        <select aria-label="Onde" value={f.onde} onChange={(e) => setF({ ...f, onde: e.target.value })}><option value="todas">Tudo</option><option value="minhas">Minhas comunidades</option><option value="salvas">Salvos</option></select>
        {!tipoFixo && <select aria-label="Tipo" value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value })}><option value="">Todos os tipos</option>{Object.entries(TIPOS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>}
        {!tipoFixo && !autor && !novo && <button onClick={() => setNovo(true)}>+ Publicar</button>}
      </div>
      {tipoFixo && <p className="dica">Para compartilhar um material seu, use o botão “Compartilhar com professores” na DUCAI Sala, no plano semanal ou no plano trimestral.</p>}
      {novo && <Editor inicial={{ ...vazio, comunidade_id: comunidade || '' }} comunidades={comunidades} fazer={fazer} cancelar={() => setNovo(false)} depois={(v) => { setNovo(false); nav('/comunidade/' + v) }} />}
      {!lista ? <p>Carregando...</p> : !lista.length ? <p className="dica">Ainda não há publicações aqui.</p> : lista.map((p) => (
        <article key={p.id} className="cartao rede-item">
          <Cabecalho p={p} />
          {p.titulo && <h3><Link to={'/comunidade/' + p.id}>{p.titulo}</Link></h3>}
          {p.material && <p className="dica">{[MATERIAL[p.material.tipo], p.material.componente, p.material.ano && rotuloAno(p.material.ano)].filter(Boolean).join(' · ')}</p>}
          <p className="rede-texto">{(p.texto || p.relato?.contexto || '').slice(0, 300)}{(p.texto || '').length > 300 && '…'}</p>
          <Link to={'/comunidade/' + p.id}>Abrir · {p.comentarios} resposta(s) · 👍 {p.gostei}</Link>
        </article>))}
      {!fim && lista?.length > 0 && <button className="link" onClick={() => ler(lista[lista.length - 1].criado_em)}>Ver mais</button>}
    </>
  )
}
const Cabecalho = ({ p }) => <p className="dica"><b>{p.autor?.nome}</b>{p.autor?.equipe && ' (Equipe DUCAI)'}{p.autor?.local && ' · ' + p.autor.local} · {quando(p.criado_em)}{p.editado_em && ' (editado)'}{p.tipo && ' · ' + TIPOS[p.tipo]}{p.comunidade && ' · ' + p.comunidade}</p>

function Denunciar({ alvo, id, fazer }) {
  const [feito, setFeito] = useState(false)
  async function enviar(e) {
    const motivo = e.target.value
    if (motivo && window.confirm(`Denunciar: ${MOTIVOS[motivo]}?`) && await fazer('com_denunciar', { p_alvo: alvo, p_id: id, p_motivo: motivo })) setFeito(true)
  }
  return feito ? <span className="dica">Denúncia enviada.</span> : <select className="rede-denunciar" aria-label="Denunciar" value="" onChange={enviar}><option value="">Denunciar…</option>{Object.entries(MOTIVOS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>
}

function Publicacao({ id, fazer }) {
  const nav = useNavigate()
  const [p, setP] = useState(undefined)
  const [texto, setTexto] = useState('')
  const [editar, setEditar] = useState(false)
  const [comunidades, setComunidades] = useState([])
  const ler = () => rpc('com_abrir', { p_id: id }).then(({ data }) => setP(data))
  useEffect(() => { ler(); rpc('com_lista_comunidades').then(({ data }) => setComunidades(data || [])) }, [id])
  const e = async (n, a) => { if (await fazer(n, a)) ler() }
  async function responder(ev) { ev.preventDefault(); if (await fazer('com_comentar', { p_post: p.id, p_texto: texto })) { setTexto(''); ler() } }
  const voltar = <Link className="voltar" to="/comunidade">‹ Voltar para a Rede DUCAI</Link>
  if (p === undefined) return <p>Carregando...</p>
  if (!p) return <>{voltar}<p className="aviso">Esta publicação não está disponível.</p></>
  return (
    <>
      {voltar}
      {editar ? <Editor inicial={{ ...p, relato: p.relato || {} }} comunidades={comunidades} fazer={fazer} cancelar={() => setEditar(false)} depois={() => { setEditar(false); ler() }} />
        : <article className="cartao">
          <Cabecalho p={p} />
          {p.oculto && <p className="aviso">Fora do ar. {p.oculto_motivo}</p>}
          {p.titulo && <h3>{p.titulo}</h3>}
          {p.texto && <p className="rede-texto">{p.texto}</p>}
          {p.relato && Object.entries(RELATO).map(([k, n]) => p.relato[k] && <p key={k} className="rede-texto"><b>{n}:</b> {p.relato[k]}</p>)}
          {p.anexo && <Material p={p} />}
          <div className="linha">
            <button className="link" onClick={() => e('com_marcar', { p_post: p.id, p_tipo: 'gostei', p_sim: !p.gostei_meu })}>{p.gostei_meu ? '👍 Gostei ✓' : '👍 Gostei'} ({p.gostei})</button>
            <button className="link" onClick={() => e('com_marcar', { p_post: p.id, p_tipo: 'salvo', p_sim: !p.salvo })}>{p.salvo ? '🔖 Salvo ✓' : '🔖 Salvar'}</button>
            {p.meu ? <>
              {!p.oculto && p.tipo !== 'material' && <button className="link" onClick={() => setEditar(true)}>Editar</button>}
              <button className="link" onClick={async () => { if (window.confirm('Apagar esta publicação e as respostas dela?') && await fazer('com_apagar', { p_alvo: 'post', p_id: p.id })) nav('/comunidade') }}>Apagar</button>
            </> : <Denunciar alvo="post" id={p.id} fazer={fazer} />}
          </div>
        </article>}
      <h3>Respostas</h3>
      {!p.respostas.length && <p className="dica">Ainda não há respostas.</p>}
      {p.respostas.map((r) => (
        <div key={r.id} className={'cartao rede-item' + (p.util_id === r.id ? ' rede-ajudou' : '')}>
          <Cabecalho p={r} />
          {p.util_id === r.id && <p><b>✓ Ajudou quem perguntou</b></p>}
          {r.oculto && <p className="aviso">Fora do ar. {r.oculto_motivo}</p>}
          <p className="rede-texto">{r.texto}</p>
          <div className="linha">
            {p.tipo === 'pergunta' && p.meu && !r.meu && <button className="link" onClick={() => e('com_ajudou', { p_post: p.id, p_comentario: p.util_id === r.id ? null : r.id })}>{p.util_id === r.id ? 'Desmarcar' : 'Essa ajudou'}</button>}
            {(r.meu || p.meu) && <button className="link" onClick={() => window.confirm('Apagar esta resposta?') && e('com_apagar', { p_alvo: 'comentario', p_id: r.id })}>Apagar</button>}
            {!r.meu && <Denunciar alvo="comentario" id={r.id} fazer={fazer} />}
          </div>
        </div>))}
      {!p.oculto && <form onSubmit={responder}><label className="campo">Sua resposta<textarea rows={3} maxLength={2000} required value={texto} onChange={(x) => setTexto(x.target.value)} /></label><button>Responder</button></form>}
    </>
  )
}

// Material compartilhado: mostra a cópia e deixa usar (atividade) ou copiar o texto (plano)
function Material({ p }) {
  const nav = useNavigate()
  const a = p.anexo
  const [msg, setMsg] = useState('')
  async function usar() {
    const { data, error } = await supabase.from('sala_atividades').insert({ titulo: (p.titulo || 'Atividade').slice(0, 120), componente_id: a.componente_id, ano: a.ano, palavras: a.palavras, questoes: a.questoes }).select('id').single()
    if (error) return setMsg('Não foi possível copiar: ' + error.message)
    nav('/sala/atividade/' + data.id)
  }
  const linhas = [
    a.habilidades?.length > 0 && ['Habilidades', a.habilidades.join(', ')],
    ...Object.entries(CAMPOS_PLANO).map(([k, n]) => a[k] && [n, a[k]]),
    ...(a.aulas || []).map((x, i) => [`Aula ${i + 1}`, [x.habilidades?.join(', '), x.conteudo, x.metodologia, x.avaliacao && 'Avaliação: ' + x.avaliacao].filter(Boolean).join('\n')]),
    ...(a.palavras || []).map((x) => [x.palavra, (x.dicas || []).filter(Boolean).join('; ')]),
  ].filter(Boolean)
  const copiar = () => navigator.clipboard.writeText([p.titulo, `Autoria: ${p.autor?.nome} (Rede DUCAI)`, ...linhas.map(([n, v]) => `${n}: ${v}`)].join('\n\n')).then(() => setMsg('Texto copiado. Cole no seu plano ou documento.'), () => setMsg('Não foi possível copiar neste aparelho. Selecione o texto e copie.'))
  return (
    <div className="rede-material">
      <p className="dica">{[MATERIAL[a.tipo], a.componente, a.ano && rotuloAno(a.ano), a.questoes?.length > 0 && `${a.questoes.length} questão(ões) do banco`].filter(Boolean).join(' · ')}</p>
      {linhas.map(([n, v], i) => <p key={i} className="rede-texto"><b>{n}:</b> {v}</p>)}
      {a.tipo === 'atividade' ? <button className="verde" onClick={usar}>Usar uma cópia na minha Sala</button> : <button className="verde" onClick={copiar}>Copiar o texto</button>}
      {msg && <p className="aviso" role="status">{msg}</p>}
    </div>
  )
}

function Comunidades({ fazer }) {
  const [lista, setLista] = useState(null)
  const [aberta, setAberta] = useState(null)
  const ler = () => rpc('com_lista_comunidades').then(({ data }) => setLista(data || []))
  useEffect(() => { ler() }, [])
  if (aberta) return <><button className="link" onClick={() => setAberta(null)}>‹ Todas as comunidades</button><h3>{aberta.nome}</h3><p className="dica">{aberta.descricao}</p><Mural fazer={fazer} comunidade={aberta.id} /></>
  if (!lista) return <p>Carregando...</p>
  return lista.map((c) => (
    <div key={c.id} className="vinc-cartao">
      <div><b>{c.nome}</b><small>{c.descricao} · {c.pessoas} pessoa(s){c.privada && ' · só convidados'}</small></div>
      <button className="link" onClick={() => setAberta(c)}>Abrir</button>
      <button className={c.participo ? 'link' : ''} onClick={async () => { if (await fazer('com_participar', { p_id: c.id, p_sim: !c.participo })) ler() }}>{c.participo ? 'Sair' : 'Participar'}</button>
    </div>))
}

function Pessoas({ fazer, meu, depois }) {
  const [busca, setBusca] = useState('')
  const [lista, setLista] = useState(null)
  const [aberta, setAberta] = useState(null)
  const ler = () => rpc('com_pessoas', { p_busca: busca.trim() || null }).then(({ data }) => setLista(data || []))
  useEffect(() => { const t = setTimeout(ler, 300); return () => clearTimeout(t) }, [busca])
  const bloquear = async (x, sim) => { if ((!sim || window.confirm(`Bloquear ${x.nome}? Vocês deixam de ver um ao outro na Rede DUCAI.`)) && await fazer('com_bloquear', { p_id: x.id, p_sim: sim })) { setAberta(null); ler(); depois() } }
  if (aberta) return <>
    <button className="link" onClick={() => setAberta(null)}>‹ Pessoas</button>
    <div className="cartao">
      <h3>{aberta.nome}</h3>
      <p className="dica">{[aberta.local, aberta.formacao, ...(aberta.componentes || []), ...(aberta.etapas || []), aberta.interesses].filter(Boolean).join(' · ')}</p>
      {aberta.apresentacao && <p className="rede-texto">{aberta.apresentacao}</p>}
      {aberta.lattes && <p><a href={aberta.lattes} target="_blank" rel="noreferrer">Currículo Lattes</a></p>}
      <div className="linha"><button className="link" onClick={() => bloquear(aberta, true)}>Bloquear</button><Denunciar alvo="perfil" id={aberta.id} fazer={fazer} /></div>
    </div>
    <Mural fazer={fazer} autor={aberta.id} />
  </>
  return <>
    <input type="search" placeholder="Buscar por nome, cidade ou interesse" aria-label="Buscar pessoas" value={busca} onChange={(e) => setBusca(e.target.value)} />
    {!lista ? <p>Carregando...</p> : !lista.length ? <p className="dica">Ninguém encontrado.</p> : lista.map((x) => (
      <div key={x.id} className="vinc-cartao"><div><b>{x.nome}</b><small>{[x.local, ...(x.componentes || [])].filter(Boolean).join(' · ')}</small></div><button className="link" onClick={() => setAberta(x)}>Ver perfil</button></div>))}
    {meu.bloqueados.length > 0 && <><h3>Bloqueados</h3>{meu.bloqueados.map((x) => <div key={x.id} className="vinc-cartao"><div><b>{x.nome}</b></div><button className="link" onClick={() => bloquear(x, false)}>Desbloquear</button></div>)}</>}
  </>
}

function Moderacao({ fazer }) {
  const [d, setD] = useState(null)
  const [f, setF] = useState({ nome: '', descricao: '', tipo: 'interesse', privada: false })
  const [conv, setConv] = useState({ comunidade: '', email: '' })
  const [msg, setMsg] = useState('')
  const ler = async () => setD(await fazer('com_moderacao') || null)
  useEffect(() => { ler() }, [])
  if (!d) return <p>Carregando...</p>
  async function decidir(x, acao) {
    const motivo = acao === 'manter' || acao === 'reativar' ? null : window.prompt('Motivo (a pessoa vai ler):')
    if (acao !== 'manter' && acao !== 'reativar' && !motivo) return
    if (await fazer('com_moderar', { p_alvo: x.alvo, p_id: x.alvo_id, p_acao: acao, p_motivo: motivo })) ler()
  }
  async function criar(e) { e.preventDefault(); if (await fazer('com_salvar_comunidade', { p_id: null, p_nome: f.nome, p_descricao: f.descricao, p_tipo: f.tipo, p_privada: f.privada, p_ativa: true })) { setF({ ...f, nome: '', descricao: '' }); ler() } }
  async function convidar(e) { e.preventDefault(); setMsg(''); if (await fazer('com_convidar', { p_comunidade: conv.comunidade, p_email: conv.email })) { setMsg('Convite registrado.'); setConv({ ...conv, email: '' }); ler() } }
  return <>
    <p className="dica">{d.pessoas} pessoa(s) · {d.publicacoes} publicação(ões) · {d.respostas} resposta(s)</p>
    <h3>Denúncias</h3>
    {!d.denuncias.length && <p className="dica">Nenhuma denúncia em aberto.</p>}
    {d.denuncias.map((x) => (
      <div key={x.alvo_id} className="cartao rede-item">
        <p className="dica"><b>{x.autor}</b> · {x.motivos.map((m) => MOTIVOS[m.motivo]).join(', ')}{x.oculto && ' · fora do ar'}</p>
        <p className="rede-texto">{x.texto}</p>
        <div className="linha"><button onClick={() => decidir(x, 'manter')}>Manter</button>{x.alvo !== 'perfil' && <button className="link" onClick={() => decidir(x, 'ocultar')}>Retirar</button>}<button className="devolver" onClick={() => decidir(x, 'suspender')}>Suspender a pessoa</button></div>
      </div>))}
    {d.suspensos.length > 0 && <><h3>Suspensos</h3>{d.suspensos.map((x) => <div key={x.id} className="vinc-cartao"><div><b>{x.nome}</b><small>{x.motivo}</small></div><button className="link" onClick={() => decidir({ alvo: 'perfil', alvo_id: x.id }, 'reativar')}>Reativar</button></div>)}</>}
    <h3>Nova comunidade</h3>
    <form className="linha" onSubmit={criar}>
      <input placeholder="Nome" required minLength={3} maxLength={80} value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} />
      <input placeholder="Descrição" maxLength={300} value={f.descricao} onChange={(e) => setF({ ...f, descricao: e.target.value })} />
      <select aria-label="Tipo" value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value })}>{['componente', 'etapa', 'territorio', 'interesse'].map((k) => <option key={k} value={k}>{k === 'territorio' ? 'território' : k}</option>)}</select>
      <label><input type="checkbox" checked={f.privada} onChange={(e) => setF({ ...f, privada: e.target.checked })} /> só convidados</label>
      <button>Criar</button>
    </form>
    <h3>Convidar para comunidade fechada</h3>
    <form className="linha" onSubmit={convidar}>
      <select aria-label="Comunidade" required value={conv.comunidade} onChange={(e) => setConv({ ...conv, comunidade: e.target.value })}><option value="">Escolha</option>{d.comunidades.filter((c) => c.privada).map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select>
      <input type="email" placeholder="E-mail da pessoa" required value={conv.email} onChange={(e) => setConv({ ...conv, email: e.target.value })} />
      <button>Convidar</button>{msg && <span className="dica">{msg}</span>}
    </form>
  </>
}
