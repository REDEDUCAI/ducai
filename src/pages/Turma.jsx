import { useEffect, useState } from 'react'
import DadosAluno from '../components/DadosAluno'
import ProfessoresDaTurma from '../components/ProfessoresDaTurma'
import { useParams, Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { TIPOS } from '../lib/provas'
import NomeAluno from '../components/NomeAluno'
import { carregarTurma } from '../lib/relatorios'
import { trimestresDaTurma } from '../lib/turnos'
import { hoje, fmtData, arred, notaTrimestreAluno, situacaoAluno, matriculaTardia } from '../lib/diario'

// Os textos e limites de cada registro vêm do regimento da rede (Configuração da rede)
const SAIDAS = { desistente: { nome: 'Desistência' }, abandono: { nome: 'Abandono' } }
const MUDANCAS = {
  avancado: { nome: 'Avanço', feito: 'avançado' }, classificado: { nome: 'Classificação', feito: 'classificado' },
  reclassificado: { nome: 'Reclassificação', feito: 'reclassificado' }, reposicionado: { nome: 'Reposicionamento', feito: 'reposicionado' },
}

export default function Turma() {
  const { id } = useParams()
  const { perfil } = useSessao()
  const [turma, setTurma] = useState(null)
  // Turma própria (uso autônomo): o dono cuida dos alunos; nada de supervisor, secretaria ou intervenções da rede
  const propria = !!turma && turma.dono_id === perfil.id
  // Na rede, o pedagogo só gerencia alunos e professores das turmas que supervisiona (travado no banco, migration 0283)
  const gestor = propria || perfil.papel === 'admin' || (!!turma && ((perfil.papel === 'pedagogo' && turma.pedagogo_id === perfil.id) || !!perfil.secretariaEscolas?.includes(turma.escola_id)))
  const [alunos, setAlunos] = useState([])
  const [nome, setNome] = useState('')
  const [lista, setLista] = useState('')
  const [msg, setMsg] = useState('')
  const [previa, setPrevia] = useState(null)
  const [provas, setProvas] = useState([])
  const [equipe, setEquipe] = useState({})
  // Só a secretaria (e o admin) vincula pedagogo supervisor e orientador (regra do usuário, 21/12/2026; travado no banco)
  const defineEquipe = perfil.papel === 'admin' || perfil.secretaria
  const [pedagogos, setPedagogos] = useState([])
  useEffect(() => { if (defineEquipe) supabase.from('perfis').select('id,nome,email,papel').in('papel', ['pedagogo', 'admin']).order('nome').then(({ data }) => setPedagogos(data || [])) }, [])
  const definirEquipe = async (campo, v) => { const { error } = await supabase.from('turmas').update({ [campo]: v || null }).eq('id', id); fim(error, 'Salvo.') }
  const [interv, setInterv] = useState([])
  const [fichaAluno, setFichaAluno] = useState(null)
  const [saida, setSaida] = useState(null)
  const [regras, setRegras] = useState({})
  useEffect(() => {
    if (turma?.escola_id && !turma.dono_id) supabase.from('escolas').select('redes(movimento)').eq('id', turma.escola_id).maybeSingle().then(({ data }) => setRegras(data?.redes?.movimento || {}))
  }, [turma?.escola_id])
  const usa = (k) => regras[k]?.ativo !== false
  const tipos = Object.keys(MUDANCAS).filter(usa)

  async function carregar() {
    const [t, a] = await Promise.all([
      supabase.from('turmas').select('*').eq('id', id).single(),
      supabase.from('alunos').select('*').eq('turma_id', id).order('numero', { nullsFirst: false }).order('nome'),
    ])
    setTurma(t.data); setAlunos(a.data || [])
    const ids = [t.data?.pedagogo_id, t.data?.orientador_id].filter(Boolean)
    if (ids.length) supabase.rpc('nomes_equipe_turma', { p_turma: id }).then(({ data }) => setEquipe(Object.fromEntries((data || []).map((p) => [p.id, p.nome]))))
    // Intervenções pedagógicas: as da turma toda aparecem aqui; as de cada aluno, na ficha dele (pedido do usuário, 21/12/2026)
    supabase.from('acompanhamentos').select('id,aluno_id,data,objetivo,material,atividade,observacao,perfis!autor_id(nome)').eq('turma_id', id).order('data', { ascending: false }).then(({ data }) => setInterv(data || []))
    supabase.from('provas').select('id,titulo,tipo,data,questoes,componentes(nome),provas_alunos(acertos)').eq('turma_id', id).order('data', { nullsFirst: false }).then(({ data }) => setProvas(data || []))
  }
  useEffect(() => { carregar() }, [id])
  // Ficha incompleta (nascimento e nome da mãe e do pai são obrigatórios)
  const [faltam, setFaltam] = useState([])
  const [dadosDe, setDadosDe] = useState(null)
  const verFaltam = () => supabase.rpc('faltam_dados', { p_turma: id }).then(({ data }) => setFaltam(data || []))
  useEffect(() => { setDadosDe(null); verFaltam() }, [id, alunos.length])

  const proximo = () => alunos.reduce((m, a) => Math.max(m, a.numero || 0), 0) + 1
  const fim = (error, ok) => { setMsg(error ? 'Erro: ' + error.message : ok); if (!error) carregar() }

  async function incluir(e) {
    e.preventDefault()
    const { error } = await supabase.from('alunos').insert({ turma_id: id, nome: nome.trim(), numero: proximo() })
    if (!error) setNome('')
    fim(error, 'Aluno incluído.')
  }

  async function incluirLista() {
    const nomes = lista.split('\n').map((n) => n.trim()).filter(Boolean)
    if (!nomes.length) return
    let n = proximo()
    const { error } = await supabase.from('alunos').insert(nomes.map((nome) => ({ turma_id: id, nome, numero: n++ })))
    if (!error) setLista('')
    fim(error, `${nomes.length} alunos incluídos.`)
  }

  async function lerPlanilha(e) {
    const arq = e.target.files[0]
    e.target.value = ''
    if (!arq) return
    if (!/\.xlsx$/i.test(arq.name)) return setMsg('Use uma planilha do Excel no formato .xlsx (em "Salvar como", escolha Pasta de Trabalho do Excel).')
    try {
      const { readSheet } = await import('read-excel-file/browser')
      const linhas = (await readSheet(arq)).map((l) => l.map((c) => (c == null ? '' : String(c).trim())))
      const iCab = linhas.findIndex((l) => l.some((c) => /^nome/i.test(c)))
      const cab = iCab >= 0 ? linhas[iCab] : []
      const cNome = iCab >= 0 ? cab.findIndex((c) => /^nome/i.test(c)) : 0
      const cNum = cab.findIndex((c) => /^(n[º°o.]?|n[uú]mero)$/i.test(c))
      const itens = linhas.slice(iCab + 1)
        .map((l) => ({ nome: l[cNome] || '', numero: cNum >= 0 && /^\d+$/.test(l[cNum]) ? Number(l[cNum]) : null }))
        .filter((x) => x.nome && !/^exemplo:/i.test(x.nome))
      if (!itens.length) return setMsg('Não encontrei nomes na planilha. Coloque os nomes em uma coluna com o título "Nome".')
      let n = proximo()
      setPrevia(itens.map((x) => ({ ...x, numero: x.numero ?? n++ })))
      setMsg('')
    } catch (err) {
      setMsg('Não foi possível ler a planilha: ' + err.message)
    }
  }

  async function confirmarPlanilha() {
    const { error } = await supabase.from('alunos').insert(previa.map((x) => ({ turma_id: id, nome: x.nome, numero: x.numero })))
    if (!error) setPrevia(null)
    fim(error, `${previa.length} alunos importados da planilha.`)
  }

  async function alterar(a, campos) {
    const { error } = await supabase.from('alunos').update(campos).eq('id', a.id)
    fim(error, 'Alteração salva.')
  }

  // Transferir, desistência e avanço: a secretaria escolhe a data do fato (e a turma, quando há destino)
  // Data do fato: hoje ou, se o ano letivo já acabou, o último dia dele
  const ultimoDia = () => [turma.data_simulada || hoje(), turma.ano_letivo + '-12-31'].sort()[0]

  async function abrirSaida(tipo, a) {
    let turmas = []
    if (!SAIDAS[tipo]) {
      const { data, error } = tipo === 'transferido' ? await supabase.rpc('turmas_para_transferir', { p_aluno: a.id }) : await supabase.rpc('turmas_para_avancar', { p_aluno: a.id, p_tipo: tipo })
      if (error) return fim(error)
      turmas = data || []
    }
    setSaida({ tipo, aluno: a, turmas, destino: '', data: ultimoDia() })
  }

  // Avanço: as notas e faltas já lançadas vão para a turma nova, no mesmo trimestre e disciplina
  async function notasParaLevar(alunoId) {
    const d = await carregarTurma(id), tris = (await trimestresDaTurma(perfil, turma)).data || [], lista = []
    for (const c of d.comps) for (const t of [1, 2, 3]) {
      const nota = notaTrimestreAluno(d, alunoId, t, c.id)
      const per = tris.find((x) => x.numero === t)
      const faltas = d.aulas.filter((x) => x.componente_id === c.id && per && x.data >= per.inicio && x.data <= per.fim).reduce((n, x) => n + (x.diario_faltas.find((f) => f.aluno_id === alunoId)?.faltas || 0), 0)
        + d.ini.filter((x) => x.aluno_id === alunoId && x.componente_id === c.id && x.trimestre === t).reduce((n, x) => n + (x.faltas || 0), 0)
      if (nota !== null || faltas) lista.push({ componente_id: c.id, trimestre: t, nota: nota === null ? null : arred(nota), faltas })
    }
    return lista
  }

  async function confirmarSaida() {
    const { tipo, aluno, data } = saida
    const d = saida.turmas.find((x) => x.turma_id === saida.destino)
    const frase = SAIDAS[tipo] ? `Registrar ${SAIDAS[tipo].nome.toLowerCase()} de ${aluno.nome} em ${fmtData(data)}?`
      : tipo === 'transferido' ? `Transferir ${aluno.nome} para ${d.escola}, turma ${d.turma}, em ${fmtData(data)}? O histórico vai junto.`
      : d.turma_id === id ? `Registrar ${aluno.nome} como ${MUDANCAS[tipo].feito} nesta turma em ${fmtData(data)}?`
      : `${MUDANCAS[tipo].nome} de ${aluno.nome} para a turma ${d.turma} em ${fmtData(data)}? As notas e faltas vão junto.`
    if (!window.confirm(frase)) return
    const p = { p_aluno: aluno.id, p_data: data }
    const { error } = SAIDAS[tipo] ? await supabase.rpc('marcar_desistente', { ...p, p_tipo: tipo })
      : tipo === 'transferido' ? await supabase.rpc('transferir_aluno', { ...p, p_turma: d.turma_id })
      : await supabase.rpc('avancar_aluno', { ...p, p_turma: d.turma_id, p_tipo: tipo, p_notas: d.turma_id === id ? [] : await notasParaLevar(aluno.id) })
    setSaida(null)
    fim(error, { desistente: 'Desistência registrada.', abandono: 'Abandono registrado.', transferido: 'Aluno transferido.' }[tipo] || `${MUDANCAS[tipo].nome}: registrado.`)
  }

  // Só na Conta Pessoal: cadastro de aluno da rede nunca é apagado.
  async function excluir(a) {
    if (!window.confirm(`Excluir ${a.nome}?`)) return
    const { error } = await supabase.from('alunos').delete().eq('id', a.id)
    fim(error, 'Aluno excluído.')
  }

  if (!turma) return <p>Carregando...</p>
  const ativos = alunos.filter((a) => a.ativo).length

  return (
    <section>
      <div className="topo-pagina">
        <Link className="voltar" to={propria ? '/minhas-turmas' : '/turmas'}>‹ Voltar para turmas</Link>
        {propria && <div className="linha"><Link className="acao-rapida azul" to={`/aprendizagem?turma=${id}`}><span>🧭</span>Mapa da aprendizagem</Link><Link className="acao-rapida" to={`/aprendizagem?turma=${id}&registrar=1`}><span>✍️</span>Registrar evidência</Link></div>}
        <h2>Turma {turma.nome} · {turma.ano_letivo} · {ativos} alunos ativos</h2>
      </div>
      {propria ? null : defineEquipe ? <div className="cartao"><h3>Equipe pedagógica da turma</h3><div className="linha">
        <label className="campo">Pedagogo(a) supervisor(a) <select value={turma.pedagogo_id || ''} onChange={(e) => definirEquipe('pedagogo_id', e.target.value)}><option value="">não definido</option>{pedagogos.map((p) => <option key={p.id} value={p.id}>{p.nome || p.email}{p.papel === 'admin' ? ' (administrador)' : ''}</option>)}</select></label>
        <label className="campo">Orientador(a) escolar <select value={turma.orientador_id || ''} onChange={(e) => definirEquipe('orientador_id', e.target.value)}><option value="">não definido</option>{pedagogos.map((p) => <option key={p.id} value={p.id}>{p.nome || p.email}{p.papel === 'admin' ? ' (administrador)' : ''}</option>)}</select></label>
      </div>{msg && <p className={msg.startsWith('Erro') ? 'erro' : 'ok'}>{msg}</p>}</div>
        : <p className="dica">Pedagogo(a) supervisor(a): <b>{equipe[turma.pedagogo_id] || 'não definido'}</b> · Orientador(a): <b>{equipe[turma.orientador_id] || 'não definido'}</b> (definidos pela secretaria)</p>}
      {!propria && !gestor && perfil.papel === 'pedagogo' && <p className="dica">Só o pedagogo supervisor desta turma e a secretaria escolar alteram alunos e professores.</p>}
      {!propria && <ProfessoresDaTurma turmaId={id} gestor={gestor} />}

      <div className="cartao">
        <h3>Provas da turma</h3>
        <div className="linha"><Link className="botao" to={'/provas/nova?turma=' + id}>{propria ? '+ Nova prova' : '+ Nova prova (Trimestral, Paralela, Diagnóstica, Monitoramento, Recuperação ou NOA)'}</Link><Link className="botao link" to="/provas">Vincular prova já montada</Link></div>
        {provas.length > 0 ? <table className="em-cartoes"><thead><tr><th>Prova</th><th>Componente</th><th>Tipo</th><th>Data</th><th>Corrigidas</th></tr></thead>
          <tbody>{provas.map((p) => <tr key={p.id}><td><Link to={'/provas/turma/' + p.id}>{p.titulo}</Link></td><td>{p.componentes?.nome}</td><td>{TIPOS[p.tipo]}</td><td>{p.data ? new Date(p.data + 'T12:00').toLocaleDateString('pt-BR') : ''}</td><td>{p.provas_alunos.filter((x) => x.acertos != null).length} de {p.provas_alunos.length}</td></tr>)}</tbody></table>
          : <p className="dica">Nenhuma prova nesta turma ainda.</p>}
      </div>

      {!propria && <div className="cartao">
        <h3>Intervenções pedagógicas com a turma toda ({interv.filter((x) => !x.aluno_id).length})</h3>
        <div className="linha"><Link className="botao" to={'/acompanhamento-turma?turma=' + id}>+ Registrar intervenção</Link></div>
        {interv.filter((x) => !x.aluno_id).map((x) => <Intervencao key={x.id} x={x} />)}
        {!interv.some((x) => !x.aluno_id) && <p className="dica">Nenhuma intervenção com a turma toda. As de cada aluno ficam na ficha dele (botão na lista de alunos).</p>}
      </div>}

      {propria && <p className="dica">🔒 Cadastre só o necessário: o primeiro nome e o número da chamada bastam. A escola e os outros professores não veem estes alunos.</p>}
      {gestor && (
        <div className="duas">
          <form onSubmit={incluir} className="cartao">
            <h3>Incluir um aluno</h3>
            <input placeholder={propria ? 'Primeiro nome do aluno' : 'Nome completo do aluno'} value={nome} onChange={(e) => setNome(e.target.value)} required />
            <button>Incluir</button>
          </form>
          <div className="cartao">
            <h3>Incluir vários (colar lista)</h3>
            <textarea rows={5} placeholder={'Um nome por linha, na ordem da chamada'} value={lista} onChange={(e) => setLista(e.target.value)} />
            <button onClick={incluirLista}>Incluir lista</button>
          </div>
          <div className="cartao">
            <h3>Importar planilha do Excel</h3>
            <p className="dica">Uma coluna com o título "Nome" (e, se quiser, uma coluna "Nº"). <a href="/modelo-alunos.xlsx" download>Baixar modelo</a></p>
            <label className="botao-arquivo">📂 Escolher planilha (.xlsx)<input type="file" accept=".xlsx" onChange={lerPlanilha} style={{ display: 'none' }} /></label>
          </div>
        </div>
      )}

      {previa && (
        <div className="cartao previa">
          <h3>Prévia: {previa.length} alunos encontrados na planilha</h3>
          <ol>{previa.slice(0, 60).map((x, i) => <li key={i}>{x.numero} · {x.nome}</li>)}</ol>
          {previa.length > 60 && <p>... e mais {previa.length - 60}.</p>}
          <div className="linha">
            <button onClick={confirmarPlanilha}>Confirmar importação</button>
            <button className="link" onClick={() => setPrevia(null)}>Cancelar</button>
          </div>
        </div>
      )}

      {faltam.length > 0 && <p className="aviso">⚠️ {faltam.length} aluno(s) sem data de nascimento ou nome da mãe e do pai na ficha.</p>}
      {dadosDe && <div><p><b>{dadosDe.nome}</b> <button type="button" className="link" onClick={() => { setDadosDe(null); verFaltam() }}>Fechar</button></p><DadosAluno key={dadosDe.id} aluno={dadosDe.id} /></div>}
      <table>
        <thead><tr><th>Nº</th><th>Nome</th><th>Situação</th>{!propria && <th>Ficha do aluno</th>}{gestor && <th />}</tr></thead>
        <tbody>
          {alunos.map((a) => (
            <tr key={a.id} className={a.situacao ? 'saiu' : a.ativo ? '' : 'inativo'}>
              <td>{gestor
                ? <input type="number" className="num" defaultValue={a.numero ?? ''} onBlur={(e) => Number(e.target.value) !== a.numero && alterar(a, { numero: e.target.value ? Number(e.target.value) : null })} />
                : a.numero}</td>
              <td>{gestor
                ? <input defaultValue={a.nome} onBlur={(e) => e.target.value.trim() && e.target.value.trim() !== a.nome && alterar(a, { nome: e.target.value.trim() })} />
                : <NomeAluno id={a.id} nome={a.nome} />}{gestor && !propria && <> <NomeAluno id={a.id}>📄 ficha</NomeAluno></>}{(faltam.includes(a.id) || (propria && gestor)) && <> <button type="button" className="link" onClick={() => setDadosDe(a)}>{faltam.includes(a.id) ? '⚠️ completar ficha' : 'dados'}</button></>}</td>
              <td>{situacaoAluno(a)}{matriculaTardia(a) && !a.situacao && <><br /><small>{matriculaTardia(a)}</small></>}</td>
              {!propria && <td><button className="link" onClick={() => setFichaAluno(a)}>📄 Intervenções ({interv.filter((x) => x.aluno_id === a.id).length})</button></td>}
              {gestor && (
                <td>
                  <button className="link" onClick={() => alterar(a, { ativo: !a.ativo })}>{a.ativo ? 'Inativar' : 'Reativar'}</button>
                  {!propria && a.ativo && (perfil.secretaria || perfil.papel === 'admin') && [['transferido', 'Transferir'], usa('desistente') && ['desistente', 'Desistente'], usa('abandono') && ['abandono', 'Abandono'], tipos.length && [tipos[0], 'Avanço e classificação']].filter(Boolean).map(([k, t]) => <span key={k}> <button className="link" onClick={() => abrirSaida(k, a)}>{t}</button></span>)}
                  {propria && <> <button className="link" onClick={() => excluir(a)}>Excluir</button></>}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {!alunos.length && <p>Nenhum aluno cadastrado nesta turma.</p>}
      {saida && <div className="modal" onClick={(e) => e.target === e.currentTarget && setSaida(null)}><div className="modal-caixa">
        <div className="modal-barra"><b>{{ transferido: 'Transferir', desistente: 'Desistente', abandono: 'Abandono' }[saida.tipo] || 'Avanço e classificação'} · {saida.aluno.nome}</b><button className="link" onClick={() => setSaida(null)}>Fechar</button></div>
        {MUDANCAS[saida.tipo] && <div className="linha"><label className="campo">Tipo<select value={saida.tipo} onChange={(e) => abrirSaida(e.target.value, saida.aluno)}>{tipos.map((k) => <option key={k} value={k}>{MUDANCAS[k].nome}</option>)}</select></label></div>}
        {saida.tipo === 'avancado' && <p><Link className="botao link" target="_blank" to={`/requerimento-avanco?aluno=${saida.aluno.id}`}>🖨 Emitir solicitação de avanço</Link></p>}
        {saida.tipo !== 'transferido' && <p className="dica">{regras[saida.tipo]?.regra || 'Siga o regimento da sua rede.'}</p>}
        {!SAIDAS[saida.tipo] && !saida.turmas.length ? <p className="dica">{saida.tipo === 'transferido' ? 'Nenhuma outra escola da rede tem turma desta série neste ano.' : 'Não há turma permitida para este tipo nesta escola.'}</p> : <div className="linha">
          <label className="campo">Data do fato<input type="date" value={saida.data} min={[turma.ano_letivo + '-01-01', turma.data_simulada || hoje()].sort()[0]} max={ultimoDia()} onChange={(e) => setSaida({ ...saida, data: e.target.value })} /></label>
          {!SAIDAS[saida.tipo] && <label className="campo">Turma de destino<select value={saida.destino} onChange={(e) => setSaida({ ...saida, destino: e.target.value })}><option value="">escolha</option>{saida.turmas.map((x) => <option key={x.turma_id} value={x.turma_id}>{x.escola ? x.escola + ' · ' : ''}{x.turma} · {x.turno}</option>)}</select></label>}
          <button disabled={!saida.data || (!SAIDAS[saida.tipo] && !saida.destino)} onClick={confirmarSaida}>Confirmar</button>
        </div>}
      </div></div>}
      {fichaAluno && <div className="modal" onClick={(e) => e.target === e.currentTarget && setFichaAluno(null)}><div className="modal-caixa">
        <div className="modal-barra"><b>Ficha do aluno · {fichaAluno.numero ? fichaAluno.numero + '. ' : ''}{fichaAluno.nome}</b><Link className="botao" to={'/acompanhamento-turma?turma=' + id + '&aluno=' + fichaAluno.id}>+ Registrar intervenção</Link><button className="link" onClick={() => setFichaAluno(null)}>Fechar</button></div>
        <h3>Intervenções pedagógicas</h3>
        {interv.filter((x) => x.aluno_id === fichaAluno.id).map((x) => <Intervencao key={x.id} x={x} />)}
        {!interv.some((x) => x.aluno_id === fichaAluno.id) && <p className="dica">Nenhuma intervenção registrada para este aluno.</p>}
      </div></div>}
      {msg && <p className="aviso">{msg}</p>}
    </section>
  )
}

function Intervencao({ x }) {
  return <div className="cartao">
    <b>{x.data.split('-').reverse().join('/')}</b> <small className="dica">por {x.perfis?.nome}</small>
    {x.objetivo && <div><b>Objetivo:</b> {x.objetivo}</div>}{x.material && <div><b>Material:</b> {x.material}</div>}{x.atividade && <div><b>Atividade:</b> {x.atividade}</div>}
    <div><b>Observação:</b> {x.observacao}</div>
  </div>
}
