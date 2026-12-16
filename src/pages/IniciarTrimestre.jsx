import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import Avaliacoes, { somaPontos } from '../components/Avaliacoes'
import { PONTOS_TRIMESTRE } from '../lib/modelo'

const fmt = (d) => d.split('-').reverse().join('/')
const quando = (d) => d && new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).replace(',', ' às')
const VAZIA = { avaliacoes: [], projeto: {}, prazo_entrega: '', orientacoes: '', calendario: {}, habilidades_prioritarias: {}, iniciado: false }
const EXTERNAS = [['paebes', 'PAEBES'], ['saev', 'SAEV'], ['saeb', 'SAEB']]

const PROJ = [['nome', 'Nome do projeto'], ['descricao', 'Descrição'], ['objetivos', 'Objetivos'], ['metodologia', 'Metodologia']]

// O pedagogo abre o trimestre: avaliações da escola (fixas no plano), projeto interdisciplinar e orientações.
export default function IniciarTrimestre() {
  const { perfil } = useSessao()
  const [escolas, setEscolas] = useState([])
  const [escola, setEscola] = useState(perfil.escola_id || '')
  const [tri, setTri] = useState(1)
  const [periodos, setPeriodos] = useState([])
  const [ab, setAb] = useState(null)
  const [msg, setMsg] = useState('')

  useEffect(() => {
    supabase.from('trimestres').select('*').eq('ano_letivo', 2027).order('numero').then(({ data }) => setPeriodos(data || []))
    supabase.from('escolas').select('id,nome').order('nome').then(({ data }) => { setEscolas(data || []); if (!escola && data?.length) setEscola(data[0].id) })
  }, [])
  useEffect(() => {
    if (!escola) return
    setMsg('')
    supabase.from('aberturas_trimestre').select('*, quem:perfis!iniciado_por(nome)').eq('escola_id', escola).eq('ano_letivo', 2027).eq('trimestre', tri).maybeSingle()
      .then(({ data }) => setAb(data || { ...VAZIA }))
  }, [escola, tri])

  const t = periodos.find((p) => p.numero === tri)
  const total = PONTOS_TRIMESTRE[tri]
  const proj = (k, v) => setAb({ ...ab, projeto: { ...ab.projeto, [k]: v } })
  const cal = ab?.calendario || {}
  const setCal = (k, v) => setAb({ ...ab, calendario: { ...cal, [k]: v } })
  const dataCampo = (k, titulo) => (
    <label className="campo curto">{titulo}<input type="date" value={cal[k] || ''} min={t?.inicio} max={t?.fim} onChange={(e) => setCal(k, e.target.value)} /></label>
  )
  const temas = cal.temas || (cal.tema ? [cal.tema] : [])
  const setTemas = (v) => setAb({ ...ab, calendario: { ...cal, temas: v, tema: undefined } })

  function problemas(iniciar) {
    const p = []
    const l = ab.avaliacoes.filter((a) => a.tipo)
    if (somaPontos(l) > total) p.push(`As avaliações da escola passam de ${total} pontos.`)
    if (iniciar) EXTERNAS.forEach(([k, n]) => { if (!cal[k]?.na && !cal[k]?.data) p.push(`${n}: informe a data ou marque "Não se aplica".`) })
    l.forEach((a, i) => { if (!a.nome?.trim() || !(Number(a.pontos) > 0) || !a.data) p.push(`Linha ${i + 1}: preencha nome, pontos e data.`) })
    return p
  }
  async function salvar(iniciar) {
    const p = problemas(iniciar)
    if (p.length) return setMsg(p.join(' '))
    const agora = new Date().toISOString()
    const dados = {
      escola_id: escola, ano_letivo: 2027, trimestre: tri,
      avaliacoes: ab.avaliacoes.filter((a) => a.tipo).map(({ fixa, ...a }) => a), projeto: ab.projeto,
      prazo_entrega: ab.prazo_entrega || null, orientacoes: ab.orientacoes, calendario: { ...cal, temas: temas.map((x) => x.trim()).filter(Boolean), tema: undefined }, atualizado_em: agora,
      ...(iniciar ? { iniciado: true, iniciado_em: agora, iniciado_por: perfil.id } : {}),
    }
    const r = await supabase.from('aberturas_trimestre').upsert(dados, { onConflict: 'escola_id,ano_letivo,trimestre' }).select('*, quem:perfis!iniciado_por(nome)').single()
    if (r.error) return setMsg('Erro: ' + r.error.message)
    setAb(r.data); setMsg(iniciar ? `${tri}º trimestre iniciado. Os professores já podem montar os planos.` : 'Alterações salvas.')
  }

  if (!ab) return <p>Carregando...</p>
  return (
    <section className="abertura">
      <h2>Iniciar trimestre 2027</h2>
      <div className="linha">
        {escolas.length > 1 && <select value={escola} onChange={(e) => setEscola(e.target.value)}>{escolas.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</select>}
        <div className="abas">{[1, 2, 3].map((n) => <button key={n} className={tri === n ? '' : 'link'} onClick={() => setTri(n)}>{n}º trimestre</button>)}</div>
      </div>
      {t && <p className="dica">Período: {fmt(t.inicio)} a {fmt(t.fim)} (Calendário Escolar 2027). Total do trimestre: {total} pontos.</p>}
      <p className={'situacao ' + (ab.iniciado ? 's-aprovado' : 's-rascunho')}>
        {ab.iniciado ? <>Trimestre iniciado em {quando(ab.iniciado_em)}{ab.quem?.nome && <> por {ab.quem.nome}</>}</> : 'Trimestre ainda não iniciado: os professores não conseguem registrar planos.'}
      </p>

      <div className="bloco b-azul">
        <h3>📝 Avaliações da escola</h3>
        <p className="dica">Entram fixas no plano de todos os professores (ex.: projeto trimestral, avaliação externa, diagnóstica). O professor completa as demais até {total} pontos.</p>
        <Avaliacoes lista={ab.avaliacoes} trimestre={tri} periodo={t} onChange={(v) => setAb({ ...ab, avaliacoes: v })} />
      </div>

      <div className="bloco b-verde">
        <h3>🤝 Projeto interdisciplinar do trimestre</h3>
        <div className="duas">
          {PROJ.map(([k, titulo]) => (
            <label key={k} className="campo">{titulo}
              {k === 'nome' ? <input value={ab.projeto[k] || ''} onChange={(e) => proj(k, e.target.value)} />
                : <textarea rows={3} value={ab.projeto[k] || ''} onChange={(e) => proj(k, e.target.value)} />}
            </label>
          ))}
        </div>
      </div>

      <div className="bloco b-lilas">
        <h3>🌱 Temas integradores comuns do trimestre</h3>
        <p className="dica">Apoiam o projeto interdisciplinar e entram nos planos de todos os professores.</p>
        {[...temas, ''].map((x, i) => (
          <div key={i} className="linha">
            <input className="largo" value={x} placeholder={i === temas.length ? '+ Adicionar tema (ex.: Educação ambiental)' : ''}
              onChange={(e) => { const v = [...temas]; v[i] = e.target.value; setTemas(v) }} />
            {i < temas.length && <button className="link" onClick={() => setTemas(temas.filter((_, j) => j !== i))}>Remover</button>}
          </div>
        ))}
      </div>

      <div className="blocos-datas">
        <div className="bloco b-laranja">
          <h3>👥 Conselho de classe</h3>
          {dataCampo('conselho', 'Data')}
        </div>
        <div className="bloco b-vermelho">
          <h3>🔁 Recuperação trimestral</h3>
          <div className="linha">{dataCampo('recuperacao_inicio', 'Início')}{dataCampo('recuperacao_fim', 'Fim')}</div>
        </div>
        <div className="bloco b-amarelo">
          <h3>🔎 Diagnóstica da escola</h3>
          <div className="linha">{dataCampo('diagnostica_inicio', 'Início')}{dataCampo('diagnostica_fim', 'Fim')}</div>
        </div>
        {EXTERNAS.map(([k, n]) => (
          <div key={k} className="bloco b-cinza">
            <h3>📊 {n}</h3>
            <label className="campo curto">Data<input type="date" value={cal[k]?.data || ''} disabled={cal[k]?.na} onChange={(e) => setCal(k, { data: e.target.value })} /></label>
            <label className="caixa"><input type="checkbox" checked={!!cal[k]?.na} onChange={(e) => setCal(k, e.target.checked ? { na: true } : {})} /> Não se aplica neste trimestre</label>
          </div>
        ))}
      </div>

      <div className="bloco b-azul-claro">
        <h3>📌 Orientações aos professores</h3>
        <div className="duas">
          <label className="campo curto">Prazo para enviar o plano trimestral
            <input type="date" value={ab.prazo_entrega || ''} onChange={(e) => setAb({ ...ab, prazo_entrega: e.target.value })} />
          </label>
          <label className="campo">Orientações gerais
            <textarea rows={3} value={ab.orientacoes || ''} placeholder="Ex.: foco em leitura e interpretação; recuperação paralela ao longo do trimestre" onChange={(e) => setAb({ ...ab, orientacoes: e.target.value })} />
          </label>
        </div>
      </div>

      <div className="linha">
        <button className="link" onClick={() => salvar(false)}>Salvar</button>
        {!ab.iniciado && <button onClick={() => salvar(true)}>▶ Iniciar {tri}º trimestre</button>}
      </div>
      {msg && <p className="aviso">{msg}</p>}
    </section>
  )
}
