import { REGRAS } from '../lib/modelo'
import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { usePendencias } from '../lib/pendencias'
import NomeAluno from '../components/NomeAluno'

// Busca Ativa: alunos com faltas elevadas, sinalização por cor e registro das ações por aluno.
// Referências: LDB art. 12, VIII (faltas acima de 30% do percentual permitido = 7,5% das aulas: notificar Conselho Tutelar,
// redação da Lei 13.803/2019) e ECA art. 56, II (comunicar ao Conselho Tutelar a reiteração de faltas injustificadas e a evasão).
const NIVEIS = {
  observacao: { cor: 'amarelo', nome: 'Em observação', curto: 'Observação' },
  alerta: { cor: 'laranja', nome: 'Em alerta', curto: 'Alerta' },
  encaminhado: { cor: 'vermelho', nome: 'Registrado na Busca Ativa e encaminhado', curto: 'Encaminhado' },
}
const TIPOS = {
  acao: 'Ação realizada pela escola',
  contato_familia: 'Contato com a família',
  resposta_familia: 'Resposta da família',
  retorno: 'Retorno do aluno',
  providencia: 'Providência tomada',
  encaminhamento: 'Encaminhamento a órgão competente',
}
const hoje = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })
const fmt = (d) => d.split('-').reverse().join('/')

export default function BuscaAtiva() {
  const { recarregar } = usePendencias() || {}
  const [lista, setLista] = useState(null)
  const [turma, setTurma] = useState('')
  const [todos, setTodos] = useState(false)
  const [aberto, setAberto] = useState(null)
  const [acoes, setAcoes] = useState([])
  const [f, setF] = useState({ data: hoje(), tipo: 'contato_familia', descricao: '', orgao: '' })
  const [msg, setMsg] = useState('')

  const ler = () => supabase.rpc('busca_ativa_frequencia').then(({ data, error }) => { setLista(data || []); if (error) setMsg('Erro: ' + error.message) })
  useEffect(() => { ler() }, [])
  const turmas = useMemo(() => [...new Map((lista || []).map((x) => [x.turma_id, x.turma])).entries()].sort((a, b) => a[1].localeCompare(b[1])), [lista])
  const vis = (lista || [])
    .filter((x) => (!turma || x.turma_id === turma) && (todos || x.pct_faltas > REGRAS.busca || x.caso_id))
    .sort((a, b) => b.pct_faltas - a.pct_faltas)

  async function sinalizar(x, nivel) {
    setMsg('')
    const { error } = x.caso_id
      ? await supabase.from('busca_ativa').update({ nivel, atualizado_em: new Date().toISOString() }).eq('id', x.caso_id)
      : await supabase.from('busca_ativa').insert({ aluno_id: x.aluno_id, turma_id: x.turma_id, nivel })
    if (error) return setMsg('Erro: ' + error.message)
    await ler(); recarregar?.()
  }
  async function abrir(x) {
    if (!x.caso_id) { await sinalizar(x, 'observacao'); const { data } = await supabase.from('busca_ativa').select('id').eq('aluno_id', x.aluno_id).single(); x = { ...x, caso_id: data?.id, nivel: 'observacao' } }
    setAberto(x); setF({ data: hoje(), tipo: 'contato_familia', descricao: '', orgao: '' })
    const { data } = await supabase.from('busca_ativa_acoes').select('*, perfis!autor_id(nome)').eq('caso_id', x.caso_id).order('data').order('criado_em')
    setAcoes(data || [])
  }
  async function registrar() {
    const { error } = await supabase.from('busca_ativa_acoes').insert({ caso_id: aberto.caso_id, data: f.data, tipo: f.tipo, descricao: f.descricao.trim(), orgao: f.tipo === 'encaminhamento' ? f.orgao.trim() || null : null })
    if (error) return setMsg('Erro: ' + error.message)
    if (f.tipo === 'encaminhamento' && aberto.nivel !== 'encaminhado') { await sinalizar(aberto, 'encaminhado'); setAberto({ ...aberto, nivel: 'encaminhado' }) }
    abrir({ ...aberto })
  }

  const Botoes = ({ x }) => (
    <span className="ba-botoes nao-imprimir">
      {Object.entries(NIVEIS).map(([k, n]) => (
        <button key={k} type="button" className={'ba-btn ' + n.cor + (x.nivel === k ? ' ativo' : '')} title={n.nome} onClick={() => sinalizar(x, k)}>{n.curto}</button>
      ))}
    </span>
  )

  return (
    <section>
      <div className="topo-pagina">
        <div className="linha entre">
          <h2>🚸 Busca Ativa</h2>
          <button type="button" className="nao-imprimir" onClick={() => window.print()}>🖨️ Emitir relatório</button>
        </div>
        <p className="dica nao-imprimir">Alunos com faltas acima de {String(REGRAS.busca).replace('.', ',')}% das aulas dadas (frequência geral, todas as disciplinas). Esse é o limite da LDB, art. 12, VIII, para notificar o Conselho Tutelar (redação da Lei 13.803/2019). O ECA, art. 56, II, manda comunicar ao Conselho Tutelar a reiteração de faltas injustificadas e a evasão escolar. Sinalize cada aluno e registre as ações.</p>
      </div>
      <div className="ba-legenda">{Object.values(NIVEIS).map((n) => <span key={n.cor}><i className={n.cor} />{n.nome}</span>)}</div>
      <div className="linha nao-imprimir">
        <label className="campo">Turma<select value={turma} onChange={(e) => setTurma(e.target.value)}><option value="">Todas</option>{turmas.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}</select></label>
        <label className="campo-check"><input type="checkbox" checked={todos} onChange={(e) => setTodos(e.target.checked)} /> Mostrar todos os alunos</label>
      </div>
      {msg && <p className="erro">{msg}</p>}
      {lista === null ? <p>Carregando...</p> : !vis.length ? <p className="dica">Nenhum aluno acima do limite de faltas{turma ? ' nesta turma' : ''}.</p> : (
        <div className="rolagem"><table className="ba-tabela em-cartoes">
          <thead><tr><th>Aluno</th><th>Turma</th><th>Aulas dadas</th><th>Faltas</th><th>% de faltas</th><th>Situação</th><th className="nao-imprimir"></th></tr></thead>
          <tbody>{vis.map((x) => (
            <tr key={x.aluno_id} className={x.nivel ? 'ba-' + NIVEIS[x.nivel].cor : ''}>
              <td><NomeAluno id={x.aluno_id} nome={x.aluno} /></td><td>{x.turma}</td><td>{x.aulas}</td><td>{x.faltas}</td>
              <td><b>{String(x.pct_faltas).replace('.', ',')}%</b></td>
              <td>{x.nivel ? NIVEIS[x.nivel].nome : 'Sem acompanhamento'}<Botoes x={x} /></td>
              <td className="nao-imprimir"><button type="button" onClick={() => abrir(x)}>📝 Registros</button></td>
            </tr>
          ))}</tbody>
        </table></div>
      )}

      {aberto && (
        <div className="modal" onClick={() => setAberto(null)}>
          <div className="modal-caixa" onClick={(e) => e.stopPropagation()}>
            <div className="linha entre"><h3>{aberto.aluno} · {aberto.turma}</h3><button type="button" className="nao-imprimir" onClick={() => setAberto(null)}>Fechar</button></div>
            <p>Faltas: <b>{aberto.faltas}</b> de {aberto.aulas} aulas ({String(aberto.pct_faltas).replace('.', ',')}%) · Situação: <b>{NIVEIS[aberto.nivel]?.nome}</b></p>
            <div className="nao-imprimir"><Botoes x={aberto} /></div>
            <h4>Histórico</h4>
            {!acoes.length ? <p className="dica">Nenhum registro ainda.</p> : (
              <ol className="ba-historico">{acoes.map((a) => (
                <li key={a.id}><b>{fmt(a.data)} · {TIPOS[a.tipo]}{a.orgao ? ' (' + a.orgao + ')' : ''}</b><br />{a.descricao}<small> · {a.perfis?.nome || ''}</small></li>
              ))}</ol>
            )}
            <div className="cartao nao-imprimir">
              <h4>Novo registro</h4>
              <div className="linha">
                <label className="campo">Data<input type="date" value={f.data} max={hoje()} onChange={(e) => setF({ ...f, data: e.target.value })} /></label>
                <label className="campo">Tipo<select value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value })}>{Object.entries(TIPOS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
                {f.tipo === 'encaminhamento' && <label className="campo">Órgão<input value={f.orgao} placeholder="Ex.: Conselho Tutelar" onChange={(e) => setF({ ...f, orgao: e.target.value })} /></label>}
              </div>
              <label className="campo">Descrição<textarea rows={3} value={f.descricao} onChange={(e) => setF({ ...f, descricao: e.target.value })} placeholder="O que foi feito, com quem falou, o que foi respondido ou combinado" /></label>
              <button type="button" disabled={f.descricao.trim().length < 5} onClick={registrar}>Salvar registro</button>
              <button type="button" onClick={() => window.print()}>🖨️ Imprimir ficha do aluno</button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
