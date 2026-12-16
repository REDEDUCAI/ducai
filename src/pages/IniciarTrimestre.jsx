import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import Avaliacoes, { somaPontos } from '../components/Avaliacoes'
import { PONTOS_TRIMESTRE } from '../lib/modelo'
import Habilidades from '../components/Habilidades'

const fmt = (d) => d.split('-').reverse().join('/')
const quando = (d) => d && new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).replace(',', ' às')
const VAZIA = { avaliacoes: [], projeto: {}, prazo_entrega: '', orientacoes: '', calendario: {}, habilidades_prioritarias: {}, iniciado: false }
const EXTERNAS = [['paebes', 'PAEBES'], ['saev', 'SAEV'], ['saeb', 'SAEB']]
const ANOS = [6, 7, 8, 9]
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
  const [comps, setComps] = useState([])
  const [hp, setHp] = useState({ comp: '', ano: 6 })

  useEffect(() => {
    supabase.from('componentes').select('codigo,nome').order('nome').then(({ data }) => { setComps(data || []); if (data?.length) setHp((h) => ({ ...h, comp: data[0].codigo })) })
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
  const chaveHp = hp.comp + '-' + hp.ano
  const prior = ab?.habilidades_prioritarias || {}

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
      prazo_entrega: ab.prazo_entrega || null, orientacoes: ab.orientacoes, calendario: cal, habilidades_prioritarias: prior, atualizado_em: agora,
      ...(iniciar ? { iniciado: true, iniciado_em: agora, iniciado_por: perfil.id } : {}),
    }
    const r = await supabase.from('aberturas_trimestre').upsert(dados, { onConflict: 'escola_id,ano_letivo,trimestre' }).select('*, quem:perfis!iniciado_por(nome)').single()
    if (r.error) return setMsg('Erro: ' + r.error.message)
    setAb(r.data); setMsg(iniciar ? `${tri}º trimestre iniciado. Os professores já podem montar os planos.` : 'Alterações salvas.')
  }

  if (!ab) return <p>Carregando...</p>
  return (
    <section>
      <h2>Iniciar trimestre 2027</h2>
      <div className="linha">
        {escolas.length > 1 && <select value={escola} onChange={(e) => setEscola(e.target.value)}>{escolas.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</select>}
        <div className="abas">{[1, 2, 3].map((n) => <button key={n} className={tri === n ? '' : 'link'} onClick={() => setTri(n)}>{n}º trimestre</button>)}</div>
      </div>
      {t && <p className="dica">Período: {fmt(t.inicio)} a {fmt(t.fim)} (Calendário Escolar 2027). Total do trimestre: {total} pontos.</p>}
      <p className={'situacao ' + (ab.iniciado ? 's-aprovado' : 's-rascunho')}>
        {ab.iniciado ? <>Trimestre iniciado em {quando(ab.iniciado_em)}{ab.quem?.nome && <> por {ab.quem.nome}</>}</> : 'Trimestre ainda não iniciado: os professores não conseguem registrar planos.'}
      </p>

      <h3>Avaliações da escola (entram fixas no plano de todos os professores)</h3>
      <p className="dica">Ex.: projeto trimestral, avaliação externa (PAEBES, SAEV) ou diagnóstica. O professor completa as demais até {total} pontos.</p>
      <Avaliacoes lista={ab.avaliacoes} trimestre={tri} periodo={t} onChange={(v) => setAb({ ...ab, avaliacoes: v })} />

      <h3>Projeto interdisciplinar do trimestre</h3>
      <div className="duas">
        {PROJ.map(([k, titulo]) => (
          <label key={k} className="campo">{titulo}
            {k === 'nome' ? <input value={ab.projeto[k] || ''} onChange={(e) => proj(k, e.target.value)} />
              : <textarea rows={3} value={ab.projeto[k] || ''} onChange={(e) => proj(k, e.target.value)} />}
          </label>
        ))}
      </div>

      <h3>Calendário do trimestre</h3>
      <div className="linha datas">
        {dataCampo('conselho', 'Conselho de classe')}
        {dataCampo('recuperacao', 'Recuperação trimestral')}
        {dataCampo('diagnostica_inicio', 'Diagnóstica da escola: início')}
        {dataCampo('diagnostica_fim', 'Diagnóstica da escola: fim')}
      </div>
      <h3>Avaliações externas</h3>
      <div className="linha datas">
        {EXTERNAS.map(([k, n]) => (
          <div key={k} className="campo curto">{n}
            <input type="date" value={cal[k]?.data || ''} disabled={cal[k]?.na} onChange={(e) => setCal(k, { data: e.target.value })} />
            <label className="caixa"><input type="checkbox" checked={!!cal[k]?.na} onChange={(e) => setCal(k, e.target.checked ? { na: true } : {})} /> Não se aplica neste trimestre</label>
          </div>
        ))}
      </div>
      <h3>Tema integrador comum do trimestre</h3>
      <label className="campo">Apoia o projeto interdisciplinar; entra nos planos de todos os professores
        <input value={cal.tema || ''} placeholder="Ex.: Educação ambiental" onChange={(e) => setCal('tema', e.target.value)} />
      </label>
      <h3>Habilidades prioritárias da escola (obrigatórias no plano)</h3>
      <p className="dica">Escolha a partir do resultado da diagnóstica. O professor do componente e do ano não consegue enviar o plano sem elas.</p>
      <div className="linha">
        <select value={hp.comp} onChange={(e) => setHp({ ...hp, comp: e.target.value })}>{comps.map((c) => <option key={c.codigo} value={c.codigo}>{c.nome}</option>)}</select>
        <select value={hp.ano} onChange={(e) => setHp({ ...hp, ano: Number(e.target.value) })}>{ANOS.map((a) => <option key={a} value={a}>{a}º ano</option>)}</select>
        <span className="dica">Já definidas: {Object.entries(prior).filter(([, v]) => v.length).map(([k, v]) => `${comps.find((c) => c.codigo === k.split('-')[0])?.nome || k.split('-')[0]} ${k.split('-')[1]}º (${v.length})`).join(', ') || 'nenhuma'}</span>
      </div>
      {hp.comp && <Habilidades key={chaveHp} componente={hp.comp} ano={hp.ano} trimestre={tri} valor={prior[chaveHp] || []} onChange={(v) => setAb({ ...ab, habilidades_prioritarias: { ...prior, [chaveHp]: v } })} />}

      <h3>Orientações aos professores</h3>
      <div className="duas">
        <label className="campo curto">Prazo para enviar o plano trimestral
          <input type="date" value={ab.prazo_entrega || ''} onChange={(e) => setAb({ ...ab, prazo_entrega: e.target.value })} />
        </label>
        <label className="campo">Orientações gerais
          <textarea rows={3} value={ab.orientacoes || ''} placeholder="Ex.: foco em leitura e interpretação; recuperação paralela ao longo do trimestre" onChange={(e) => setAb({ ...ab, orientacoes: e.target.value })} />
        </label>
      </div>

      <div className="linha">
        <button className="link" onClick={() => salvar(false)}>Salvar</button>
        {!ab.iniciado && <button onClick={() => salvar(true)}>▶ Iniciar {tri}º trimestre</button>}
      </div>
      {msg && <p className="aviso">{msg}</p>}
    </section>
  )
}
