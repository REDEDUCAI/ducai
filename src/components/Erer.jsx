import { useEffect, useState } from 'react'
import { carregarErer, fichasDe, itemDaFicha, datasErer, BASE_LEGAL, NOME_ERER } from '../lib/erer'
import { useLiberado } from '../lib/planos'

const br = (s) => s.split('-').reverse().slice(0, 2).join('/')

// Datas de ERER do período (planos, Agenda e Planner)
export function DatasErer({ de, ate, uf }) {
  const ds = datasErer(de, ate, uf)
  return ds.length ? <p className="erer-datas">🗓️ <b>ERER:</b> {ds.map((d) => `${d.inicio === d.fim ? br(d.inicio) : `${br(d.inicio)} a ${br(d.fim)}`} · ${d.titulo} (${d.base})`).join('; ')}</p> : null
}

// Bloco "Incluir ERER" dos planos. doPlano: propostas do plano trimestral, oferecidas primeiro no semanal
export default function Erer({ valor, onChange, onIncluir, editar, comp, ano, tri, bncc, doPlano = [], de, ate, uf, gestor }) {
  const [aberto, setAberto] = useState(false)
  const [fichas, setFichas] = useState([])
  const completas = useLiberado('erer_fichas')
  useEffect(() => { if (aberto) carregarErer().then(setFichas) }, [aberto])
  const lista = valor || []
  const ja = (f) => lista.some((x) => x.id === f.id)
  const incluir = (f) => { const x = itemDaFicha(completas || f.livre ? f : { ...f, atividade: '', material: '', avaliacao: '' }); onIncluir ? onIncluir(x) : onChange([...lista, x]); setAberto(false) }
  const muda = (i, k, v) => onChange(lista.map((x, j) => (j === i ? { ...x, [k]: v } : x)))
  const dela = fichasDe(fichas, bncc, comp, ano, tri).filter((f) => !doPlano.some((p) => p.id === f.id))
  const opcao = (f, rot) => (
    <div key={f.id} className="erer-opcao">
      <div><b>{f.tema}</b> <small className="dica">{(f.habilidades || []).join(', ')}{rot && ` · ${rot}`}</small>
        {(completas || f.livre) && <p>{f.atividade}</p>}</div>
      <button type="button" disabled={ja(f)} onClick={() => incluir(f)}>{ja(f) ? '✓ Incluída' : 'Incluir'}</button>
    </div>
  )
  return (
    <div className="bloco erer">
      <h3>{NOME_ERER} (ERER)</h3>
      {de && ate && <DatasErer de={de} ate={ate} uf={uf} />}
      {!lista.length && <p className="dica">{gestor ? 'Este plano ainda não tem proposta de ERER.' : 'Opcional neste plano. A história e a cultura afro-brasileira, africana e indígena são obrigatórias em todo o currículo.'}</p>}
      {lista.map((x, i) => (
        <div key={x.id} className="cartao">
          <div className="linha entre"><small className="dica">{(x.habilidades || []).join(', ') || 'Tema próprio'}</small>
            {editar && <button type="button" className="link" onClick={() => onChange(lista.filter((_, j) => j !== i))}>Remover</button>}</div>
          <label className="campo">Tema<input value={x.tema || ''} disabled={!editar} onChange={(e) => muda(i, 'tema', e.target.value)} /></label>
          <label className="campo">Atividade<textarea rows={3} value={x.atividade || ''} disabled={!editar} onChange={(e) => muda(i, 'atividade', e.target.value)} /></label>
          <div className="duas">
            <label className="campo">Material<textarea rows={2} value={x.material || ''} disabled={!editar} onChange={(e) => muda(i, 'material', e.target.value)} /></label>
            <label className="campo">Como avaliar<textarea rows={2} value={x.avaliacao || ''} disabled={!editar} onChange={(e) => muda(i, 'avaliacao', e.target.value)} /></label>
          </div>
          {x.fonte && <small className="dica">Onde buscar: {x.fonte}</small>}
        </div>
      ))}
      {editar && !aberto && <button type="button" onClick={() => setAberto(true)}>+ Incluir ERER</button>}
      {editar && aberto && (
        <div className="cartao">
          <b>Escolha uma proposta. Depois de incluir, você pode editar tudo.</b>
          {doPlano.map((f) => opcao({ ...f, livre: true }, 'do seu plano trimestral'))}
          {dela.map((f) => opcao(f, f.agora ? `habilidade do ${tri}º trimestre` : 'pode ser usada em qualquer trimestre'))}
          {!doPlano.length && !dela.length && <p className="dica">Ainda não há proposta pronta para esta disciplina e este ano. Use um tema próprio.</p>}
          <div className="linha">
            <button type="button" className="link" onClick={() => incluir({ id: 'p' + Date.now(), tema: '', habilidades: [], atividade: '', material: '', avaliacao: '', livre: true })}>+ Tema próprio</button>
            <button type="button" className="link" onClick={() => setAberto(false)}>Fechar</button>
          </div>
        </div>
      )}
      <small className="dica">Base legal: {BASE_LEGAL}</small>
    </div>
  )
}
