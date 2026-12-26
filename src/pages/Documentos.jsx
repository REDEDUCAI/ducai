import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { modoDe } from '../lib/modo'
import { useLiberado } from '../lib/planos'
import { novoDocumento, PAPEIS, quando, limparImagens } from '../lib/documentos'
import '../components/documentos/documentos.css'
import { perguntar } from '../lib/perguntar'

// Conta Pessoal › Documentos: pastas, documentos próprios, compartilhados comigo e lixeira.
// Igual na rede e na Conta Pessoal; o limite do plano vale só na Conta Pessoal.
const SUGESTOES = ['Planos', 'Atividades', 'Relatórios', 'Reuniões']
export default function Documentos() {
  const { perfil } = useSessao()
  const nav = useNavigate()
  const pessoal = modoDe(perfil) === 'autonomo'
  const noPlano = useLiberado('documentos')
  const liberado = noPlano
  const [docs, setDocs] = useState(null)
  const [pastas, setPastas] = useState([])
  const [espaco, setEspaco] = useState(0)
  const [onde, setOnde] = useState('todos') // todos | sem | lixeira | id da pasta
  const [busca, setBusca] = useState('')
  const [msg, setMsg] = useState('')
  async function carregar() {
    const [d, p, e] = await Promise.all([supabase.rpc('meus_documentos'), supabase.from('documento_pastas').select('id,nome').order('nome'), supabase.rpc('meu_espaco')])
    setDocs(d.data || []); setPastas(p.data || []); setEspaco(e.data || 0)
    if (d.error) setMsg('Não foi possível carregar os documentos. Atualize a página.')
  }
  useEffect(() => { carregar(); limparImagens().catch(() => {}) }, [])
  // Atalho "Abrir" do Início: leva direto ao bloco dos compartilhados
  useEffect(() => { if (docs && new URLSearchParams(window.location.search).get('ver') === 'comigo') document.getElementById('comigo')?.scrollIntoView() }, [!docs])
  const pasta = pastas.find((p) => p.id === onde)
  const feito = (error, ok) => { setMsg(error ? 'Não foi possível: ' + error.message : ok || ''); carregar() }
  async function novo() { const { data, error } = await novoDocumento(pasta?.id); if (error) return setMsg('Não foi possível criar: ' + error.message); nav('/documentos/' + data.id) }
  async function novaPasta(nome) {
    const n = (nome || await perguntar('Nome da pasta:') || '').trim(); if (!n) return
    const { data, error } = await supabase.from('documento_pastas').insert({ nome: n.slice(0, 60) }).select('id').single()
    feito(error && (error.code === '23505' ? { message: 'já existe uma pasta com este nome.' } : error)); if (data) setOnde(data.id)
  }
  async function renomear() {
    const n = (await perguntar('Novo nome da pasta:', pasta.nome) || '').trim(); if (!n || n === pasta.nome) return
    const { error } = await supabase.from('documento_pastas').update({ nome: n.slice(0, 60) }).eq('id', pasta.id)
    feito(error && (error.code === '23505' ? { message: 'já existe uma pasta com este nome.' } : error))
  }
  async function excluirPasta() {
    if (!window.confirm(`Excluir a pasta "${pasta.nome}"? Os documentos dela não são excluídos: ficam em "Sem pasta".`)) return
    const { error } = await supabase.from('documento_pastas').delete().eq('id', pasta.id)
    if (!error) setOnde('todos'); feito(error, 'Pasta excluída. Os documentos continuam guardados.')
  }
  const mudar = (d, campos, ok) => supabase.from('documentos').update(campos).eq('id', d.id).then(({ error }) => feito(error, ok))
  const duplicar = (d) => supabase.rpc('copiar_documento', { p_id: d.id }).then(({ error }) => feito(error, `Cópia de "${d.titulo}" criada.`))
  const sair = (d) => window.confirm(`Remover "${d.titulo}" da sua lista de compartilhados? O documento original não é apagado. Para voltar a ver, o dono precisa compartilhar de novo.`) && supabase.from('documento_acessos').delete().eq('documento_id', d.id).eq('email', perfil.email.toLowerCase()).then(({ error }) => feito(error, 'Removido da sua lista.'))
  const apagar = (d) => window.confirm(`Apagar "${d.titulo}" de vez? Não será possível recuperar.`) && supabase.from('documentos').delete().eq('id', d.id).then(({ error }) => { feito(error, 'Documento apagado.'); limparImagens().catch(() => {}) })

  if (!docs) return <p>Carregando...</p>
  const meus = docs.filter((d) => d.papel === 'dono' && !d.excluido_em), comigo = docs.filter((d) => d.papel !== 'dono'), lixo = docs.filter((d) => d.excluido_em)
  const base = onde === 'todos' ? meus : onde === 'sem' ? meus.filter((d) => !d.pasta_id) : onde === 'lixeira' ? lixo : meus.filter((d) => d.pasta_id === onde)
  const achar = (l) => l.filter((d) => d.titulo.toLowerCase().includes(busca.trim().toLowerCase()))
  const lista = achar(base), recebidos = achar(comigo.filter((d) => !d.excluido_em))
  const Aba = ({ k, icone, nome, n }) => <button className={onde === k ? '' : 'link'} aria-pressed={onde === k} onClick={() => { setOnde(k); setMsg('') }}>{icone} {nome}{n > 0 && ` (${n})`}</button>
  const itens = (l) => <ul className="doc-lista">{l.map((d) => <li key={d.id}>
          <Link to={'/documentos/' + d.id}><b>{d.novo && <span className="selo ok">Novo</span>} {d.titulo}</b><small>{[d.papel !== 'dono' && `De ${d.dono} · ${PAPEIS[d.papel]}`, 'Alterado em ' + quando(d.atualizado_em), d.pessoas > 0 && `👥 ${d.pessoas} ${d.pessoas === 1 ? 'pessoa' : 'pessoas'}`].filter(Boolean).join(' · ')}</small></Link>
          <span className="doc-item-acoes">{d.excluido_em ? <><button className="link" onClick={() => mudar(d, { excluido_em: null }, 'Documento restaurado.')}>Restaurar</button><button className="link" onClick={() => apagar(d)}>Apagar de vez</button></>
            : <>{d.papel === 'dono' && pastas.length > 0 && <select aria-label={'Pasta de ' + d.titulo} value={d.pasta_id || ''} onChange={(e) => mudar(d, { pasta_id: e.target.value || null })}><option value="">Sem pasta</option>{pastas.map((p) => <option key={p.id} value={p.id}>📁 {p.nome}</option>)}</select>}
              {liberado && <button className="link" onClick={() => duplicar(d)}>Duplicar</button>}
              {d.papel === 'dono' ? <button className="link" onClick={() => mudar(d, { excluido_em: new Date().toISOString() }, `"${d.titulo}" foi para a lixeira.`)}>Excluir</button> : <button className="link" onClick={() => sair(d)}>Remover da minha lista</button>}</>}</span>
        </li>)}</ul>
  return (
    <section>
      <div className="topo-pagina">
        <h2>Documentos</h2>
        <p className="dica">Escreva e organize os seus textos. Só você vê, a menos que compartilhe.</p>
      </div>
      {!liberado && <p className="aviso">Criar documentos não faz parte do seu plano. O que você já criou continua guardado: você pode ler e baixar.</p>}
      <div className="doc-bloco doc-organizar">
        {liberado && <div className="linha"><button className="doc-novo" onClick={novo}>➕ Novo documento{pasta && ` em ${pasta.nome}`}</button><button className="link" onClick={() => novaPasta()}>📁 Nova pasta</button></div>}
        {<div className="doc-pastas" role="group" aria-label="Pastas">
          <Aba k="todos" icone="📄" nome="Todos" n={meus.length} />
          {pastas.map((p) => <Aba key={p.id} k={p.id} icone="📁" nome={p.nome} n={meus.filter((d) => d.pasta_id === p.id).length} />)}
          {pastas.length > 0 && meus.some((d) => !d.pasta_id) && <Aba k="sem" icone="📄" nome="Sem pasta" n={meus.filter((d) => !d.pasta_id).length} />}
          {lixo.length > 0 && <Aba k="lixeira" icone="🗑" nome="Lixeira" n={lixo.length} />}
        </div>}
        {liberado && !pastas.length && <div className="linha at-sug"><small className="dica">Sugestões de pasta:</small>{SUGESTOES.map((s) => <button key={s} className="link" onClick={() => novaPasta(s)}>+ {s}</button>)}</div>}
      </div>
      {pasta && <div className="linha"><button className="link" onClick={renomear}>Renomear pasta</button><button className="link" onClick={excluirPasta}>Excluir pasta</button></div>}
      {base.length + comigo.length > 6 && <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Procurar pelo título" aria-label="Procurar pelo título" />}
      {msg && <p className="aviso" role="status">{msg}</p>}
      <div className="doc-bloco doc-meus">
        <h3>📄 {onde === 'lixeira' ? 'Lixeira' : pasta ? `Meus documentos · ${pasta.nome}` : 'Meus documentos'} ({lista.length})</h3>
        {lista.length ? itens(lista) : <p className="dica">{busca ? 'Nada encontrado.' : onde === 'lixeira' ? 'A lixeira está vazia.' : 'Nenhum documento aqui ainda.'}</p>}
      </div>
      <div className="doc-bloco doc-comigo" id="comigo">
        <h3>👥 Compartilhados comigo ({recebidos.length})</h3>
        {recebidos.length ? itens(recebidos) : <p className="dica">{busca ? 'Nada encontrado.' : 'Ninguém compartilhou documentos com você ainda.'}</p>}
      </div>
      {espaco > 1e6 && <p className="dica">Espaço usado: {(espaco / 1e6).toFixed(1).replace('.', ',')} MB de 20 MB.</p>}
      {<div className="doc-outros"><h3>Seus outros materiais</h3><div className="linha">{[['/plano-trimestral', 'Planos trimestrais'], ['/plano-semanal', 'Planos semanais'], ['/provas', 'Provas'], ['/sala', 'DUCAI Sala']].map(([r, n]) => <Link key={r} className="btn-secundario" to={r}>{n}</Link>)}</div></div>}
    </section>
  )
}
