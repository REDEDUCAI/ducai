import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { ANO_LETIVO, anosDaRede, rotuloAno, colunaComps } from '../lib/ano'
import { useAutoSalvar, StatusSalvo } from '../lib/autosalvar'
import { useSessao } from '../lib/sessao'
import { escolaAtiva } from '../lib/modo'
import { carregarBncc, anoDaTurma } from '../lib/bncc'
import { baixarWord, baixarPdf } from '../lib/exportar'
import { SECOES, visivel, vazio, faltaParaEnviar, paraCopiar, idade } from '../lib/pei'
import Habilidades from '../components/Habilidades'
import DocumentoPei from '../components/DocumentoPei'

// Educação especial: laudo (só equipe gestora) e PEI no modelo da rede, por semestre, com o mesmo caminho do Plano de Ensino:
// preencher (salva sozinho) → prévia → enviar ao pedagogo → aprovar ou devolver → PDF/Word.
const NOME = { rascunho: 'Rascunho', enviado: 'Enviado, aguardando aprovação', devolvido: 'Devolvido para ajustes', aprovado: 'Aprovado' }
const ACAO = { rascunho: 'Criado', enviado: 'Enviado', aprovado: 'Aprovado', devolvido: 'Devolvido' }
const quando = (d) => new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).replace(',', ' às')

function Campo({ c, v, muda, bloqueado }) {
  if (c.tipo === 'simnao' || c.tipo === 'unico') {
    const ops = c.tipo === 'simnao' ? [['nao', 'Não'], ['sim', 'Sim']] : c.opcoes.map((o) => [o, o])
    return <div className="campo">{c.t}<div className="pei-opcoes">{ops.map(([k, t]) => <label key={k}><input type="radio" name={c.k} checked={v === k} disabled={bloqueado} onChange={() => muda(k)} /> {t}</label>)}</div></div>
  }
  if (c.tipo === 'varios') {
    const l = v || []
    return <div className="campo">{c.t}<div className="pei-opcoes">{c.opcoes.map((o) => <label key={o}><input type="checkbox" checked={l.includes(o)} disabled={bloqueado} onChange={() => muda(l.includes(o) ? l.filter((x) => x !== o) : [...l, o])} /> {o}</label>)}</div></div>
  }
  return <label className="campo">{c.t}{c.tipo === 'area'
    ? <textarea rows={4} value={v || ''} disabled={bloqueado} onChange={(e) => muda(e.target.value)} aria-label={c.t || c.titulo} />
    : <input type={c.tipo === 'data' ? 'date' : 'text'} value={v || ''} disabled={bloqueado} onChange={(e) => muda(e.target.value)} />}</label>
}

// Habilidades do currículo (opcional), de qualquer componente e ano: o PEI pode retomar habilidades de anos anteriores
function EscolheHabilidades({ turma, valor, muda, bloqueado }) {
  const [comps, setComps] = useState([])
  const [cod, setCod] = useState('')
  const [ano, setAno] = useState(anoDaTurma(turma) || (anosDaRede()[0] === 10 ? 10 : 6))
  useEffect(() => { supabase.from('componentes').select('codigo,nome').eq(colunaComps(), true).order('nome').then(({ data }) => setComps(data || [])) }, [])
  const troca = async (codigos) => {
    const cur = await carregarBncc(cod)
    muda(codigos.map((c) => valor.find((h) => h.c === c) || { c, t: cur.find((h) => h.c === c)?.t || '' }))
  }
  return <>
    {valor.map((h) => <div key={h.c} className="pei-hab"><span><b>{h.c}</b> {h.t}</span>{!bloqueado && <button type="button" className="link" onClick={() => muda(valor.filter((x) => x.c !== h.c))}>Retirar</button>}</div>)}
    {!bloqueado && <details><summary>+ Escolher habilidades do currículo (opcional)</summary>
      <div className="linha">
        <label className="campo">Componente<select value={cod} onChange={(e) => setCod(e.target.value)}><option value="">Escolha</option>{comps.map((c) => <option key={c.codigo} value={c.codigo}>{c.nome}</option>)}</select></label>
        <label className="campo">Ano<select value={ano} onChange={(e) => setAno(Number(e.target.value))}>{anosDaRede().map((n) => <option key={n} value={n}>{rotuloAno(n)}</option>)}</select></label>
      </div>
      {cod && <Habilidades key={cod + ano} componente={cod} ano={ano} valor={valor.map((h) => h.c)} onChange={troca} />}
    </details>}
  </>
}

export default function EducacaoEspecial() {
  const { perfil } = useSessao()
  const [qs] = useSearchParams()
  const [turmas, setTurmas] = useState(null)
  const [turma, setTurma] = useState('')
  const [alunos, setAlunos] = useState([])
  const [aluno, setAluno] = useState(qs.get('aluno') || '')
  const [sem, setSem] = useState(1)
  const [r, setR] = useState(null)
  const [dados, setDados] = useState({})
  const [laudo, setLaudo] = useState(null)
  const [obs, setObs] = useState('')
  const [acessos, setAcessos] = useState([])
  const [escola, setEscola] = useState(null)
  const [profsAee, setProfsAee] = useState([])
  const [previa, setPrevia] = useState(null)
  const [msg, setMsg] = useState('')
  const t = turmas?.find((x) => x.id === turma)
  const al = alunos.find((a) => a.id === aluno)

  const lerTurmas = () => supabase.rpc('pei_turmas', { p_ano: ANO_LETIVO }).then(({ data, error }) => {
    if (error) setMsg('Erro: ' + error.message)
    const ativa = escolaAtiva(perfil), l = (data || []).filter((x) => !ativa || x.escola_id === ativa)
    setTurmas(l)
    // Abre primeiro a turma do link ou a que o pedagogo supervisiona
    setTurma((a) => a || (l.find((x) => x.id === qs.get('turma')) || l.find((x) => x.pedagogo_id === perfil.id) || l[0])?.id || '')
  })
  const lerAlunos = () => supabase.rpc('pei_alunos', { p_turma: turma, p_ano: ANO_LETIVO }).then(({ data }) => setAlunos(data || []))
  useEffect(() => { lerTurmas() }, [])
  useEffect(() => { if (!turma) return; setAlunos([]); lerAlunos() }, [turma])
  useEffect(() => { if (t) supabase.from('escolas').select('nome,redes(municipio,logo,logo_cabecalho)').eq('id', t.escola_id).maybeSingle().then(({ data }) => setEscola(data)) }, [t?.escola_id])

  // Salvamento automático: só os campos alterados vão ao banco, para não apagar o que outra pessoa escreveu ao mesmo tempo
  const pend = useRef(null)
  const fila = useRef(Promise.resolve(true))
  const gravar = () => (fila.current = fila.current.then(async () => {
    const p = pend.current
    if (!p) return true
    pend.current = null
    // Se falhar, o que não foi salvo volta para a fila (sem passar por cima do que foi digitado depois)
    const volta = (x) => { if (!pend.current || (pend.current.aluno === p.aluno && pend.current.sem === p.sem)) pend.current = { ...p, ...x, ...pend.current, campos: { ...x.campos, ...pend.current?.campos } } }
    if (Object.keys(p.campos).length) {
      const { error } = await supabase.rpc('salvar_pei', { p_aluno: p.aluno, p_ano: ANO_LETIVO, p_semestre: p.sem, p_campos: p.campos })
      if (error) { volta(p); return error.message }
      if (!r?.pei) { setR((x) => x && !x.pei ? { ...x, pei: { status: 'rascunho', dados: {} } } : x); lerAlunos() }
    }
    if (p.laudo?.descricao?.trim()) {
      const { error } = await supabase.rpc('salvar_laudo', { p_aluno: p.aluno, p: p.laudo })
      if (error) { volta({ campos: {}, laudo: p.laudo }); return error.message }
    }
    return true
  }))
  const auto = useAutoSalvar(gravar)
  const anota = (x) => { pend.current = { aluno, sem, campos: {}, ...pend.current, ...x }; auto.agendar() }
  const mudar = (campos) => { setMsg(''); setDados((d) => ({ ...d, ...campos })); anota({ campos: { ...pend.current?.campos, ...campos } }) }
  const mudaLaudo = (v) => { setLaudo(v); anota({ laudo: v }) }
  // Antes de trocar de aluno, turma ou semestre, salva o que falta. Se não salvar, fica onde está.
  const sair = async (fn) => {
    auto.agora()
    const ok = await gravar()
    if (ok !== true) return setMsg('Erro: o PEI não foi salvo (' + ok + ').')
    fn()
  }

  const vez = useRef(0)
  async function abrir() {
    const minha = ++vez.current
    const { data, error } = await supabase.rpc('abrir_educacao_especial', { p_aluno: aluno, p_ano: ANO_LETIVO, p_semestre: sem })
    if (minha !== vez.current) return
    if (error) { setR(null); return setMsg('Erro: ' + error.message) }
    setR(data); setDados({ ...data.cadastro, ...data.pei?.dados }); setObs(data.pei?.observacao_pedagogo || '')
    if (data.pedagogo) supabase.rpc('pei_professores_aee', { p_turma: turma }).then(({ data: l }) => minha === vez.current && setProfsAee(l || []))
    if (!data.gestor) return
    setLaudo(data.laudo || { descricao: '', data_laudo: '', profissional: '', observacao: '' })
    const { data: l } = await supabase.from('acessos_sensiveis').select('id,tipo,em,perfis(nome)').eq('aluno_id', aluno).order('em', { ascending: false }).limit(30)
    if (minha === vez.current) setAcessos(l || [])
  }
  useEffect(() => { vez.current++; setR(null); setDados({}); setLaudo(null); setAcessos([]); setMsg(''); setPrevia(null); if (aluno) abrir() }, [aluno, sem])

  // O(a) Professor(a) Colaborativo(a) do AEE prepara o PEI e vê família e saúde, só dos alunos indicados aqui pelo pedagogo
  async function definirAee(id) {
    const { error } = await supabase.rpc('definir_aee', { p_aluno: aluno, p_perfil: id || null })
    if (error) return setMsg('Erro: ' + error.message)
    const nome = profsAee.find((x) => x.id === id)?.nome || ''
    setR((x) => ({ ...x, aee: id }))
    if (r.pei && ['rascunho', 'devolvido'].includes(r.pei.status)) mudar({ professor_especializado: nome })
    else if (!r.pei) setDados((d) => ({ ...d, professor_especializado: nome }))
    setMsg(nome ? `${nome} agora acessa o PEI deste aluno.` : 'Este aluno está sem Professor(a) Colaborativo(a) do AEE.')
  }
  async function mudarStatus(status) {
    const ok = await gravar()
    if (ok !== true) return setMsg('Erro: ' + ok)
    const { error } = await supabase.rpc('mudar_status_pei', { p_aluno: aluno, p_ano: ANO_LETIVO, p_semestre: sem, p_status: status, p_observacao: obs })
    setPrevia(null)
    if (error) return setMsg('Erro: ' + error.message)
    await abrir(); lerAlunos(); lerTurmas()
    setMsg({ enviado: 'PEI enviado ao pedagogo.', aprovado: 'PEI aprovado.', devolvido: 'PEI devolvido com as observações.' }[status])
  }
  async function copiar() {
    const { data, error } = await supabase.rpc('abrir_educacao_especial', { p_aluno: aluno, p_ano: ANO_LETIVO, p_semestre: 1 })
    if (error) return setMsg('Erro: ' + error.message)
    if (!data.pei) return setMsg('Este aluno não tem PEI no 1º semestre.')
    mudar(paraCopiar(data.pei.dados))
    setMsg('Copiado do 1º semestre. Atualize os objetivos, as metodologias e a data de elaboração.')
  }
  function pedirEnvio() {
    const f = faltaParaEnviar(dados)
    if (f.length) return setMsg('Antes de enviar, preencha: ' + f.join('; ') + '.')
    setMsg(''); setPrevia('enviar')
  }

  if (!turmas) return <p>{msg || 'Carregando...'}</p>
  const status = r?.pei?.status || 'rascunho'
  const bloqueado = (c) => (status === 'enviado' && !r.pedagogo) || (status === 'aprovado' && !c.fim)
  const oculto = (s, c) => !r.familia && (s.restrita || c.restrito)
  const aguardando = turmas.filter((x) => x.aguardando)
  const nomeArq = `PEI - ${dados.nome || ''} - ${sem}º semestre ${ANO_LETIVO}`.replace(/[\\/:*?"<>|]/g, '-')
  return (
    <section>
      <div className="topo-pagina">
        <h2>Educação especial: PEI {ANO_LETIVO}</h2>
        <p className="dica">Plano Educacional Individualizado no modelo da rede, construído pela equipe e pelos professores da turma, com aprovação do pedagogo (Lei 13.146/2015, Lei Brasileira de Inclusão). Laudo, dados da família e de saúde têm acesso restrito (LGPD, arts. 11 e 14), e a DUCAI registra quem abre cada documento.</p>
      </div>
      {!turmas.length && <p className="aviso">Nenhuma turma disponível para você neste ano letivo.</p>}
      {aguardando.length > 0 && <p className="aviso">PEI aguardando aprovação do pedagogo: {aguardando.map((x) => `${x.nome} (${x.aguardando})`).join(', ')}.</p>}
      {turmas.length > 0 && <div className="linha">
        <label className="campo">Turma<select value={turma} onChange={(e) => { const v = e.target.value; sair(() => { setAluno(''); setTurma(v) }) }}>{turmas.map((x) => <option key={x.id} value={x.id}>{x.nome}{escolaAtiva(perfil) ? '' : ' · ' + x.escola}</option>)}</select></label>
        <label className="campo">Aluno<select value={aluno} onChange={(e) => { const v = e.target.value; sair(() => setAluno(v)) }}><option value="">Escolha</option>
          {[...alunos].sort((a, b) => !!(b.sem1 || b.sem2) - !!(a.sem1 || a.sem2)).map((a) => <option key={a.id} value={a.id}>{a.sem1 || a.sem2 ? '★ ' : ''}{a.numero}. {a.nome}{a.sem1 || a.sem2 ? ' (tem PEI)' : ''}</option>)}</select></label>
        {aluno && <div className="abas">{[1, 2].map((n) => <button key={n} className={sem === n ? '' : 'link'} onClick={() => sem !== n && sair(() => setSem(n))}>{n}º semestre<small>{NOME[al?.['sem' + n]]?.split(',')[0] || 'Não iniciado'}</small></button>)}</div>}
      </div>}

      {!aluno && alunos.some((a) => a.sem1 || a.sem2) && <div className="tabela-rolagem"><table className="tab-grade em-cartoes"><thead><tr><th>Aluno com PEI</th><th>1º semestre</th><th>2º semestre</th><th /></tr></thead>
        <tbody>{alunos.filter((a) => a.sem1 || a.sem2).map((a) => <tr key={a.id}><td>{a.nome}</td><td>{NOME[a.sem1] || '—'}</td><td>{NOME[a.sem2] || '—'}</td><td><button onClick={() => { setSem(a.sem2 ? 2 : 1); setAluno(a.id) }}>Abrir</button></td></tr>)}</tbody></table></div>}

      {aluno && r && <>
        <p className={'situacao s-' + status}>{r.pei ? NOME[status] : 'PEI ainda não iniciado: comece a preencher e ele será criado'}</p>
        {status === 'devolvido' && r.pei.observacao_pedagogo && <p className="aviso">Observações do pedagogo: {r.pei.observacao_pedagogo}</p>}
        {status === 'aprovado' && <p className="dica">Com o PEI aprovado, ficam abertas a data de revisão e as seções 12 a 14, do fechamento do semestre.</p>}
        {status !== 'aprovado' && !(status === 'enviado' && !r.pedagogo) && <p className="dica">💾 Tudo é salvo automaticamente enquanto você preenche. Os dados do cadastro do aluno já vêm preenchidos.</p>}
        {sem === 2 && ['rascunho', 'devolvido'].includes(status) && <p><button onClick={copiar}>⧉ Copiar do 1º semestre</button></p>}

        {r.pedagogo && <label className="campo pei-aee">Professor(a) Colaborativo(a) do AEE que acompanha este aluno
          <select value={r.aee || ''} onChange={(e) => definirAee(e.target.value)}><option value="">Nenhum</option>{profsAee.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select>
          <small className="dica">{profsAee.length ? 'Quem você indicar prepara este PEI e vê também os dados da família e de saúde do aluno.' : 'A escola ainda não tem Professor(a) Colaborativo(a) do AEE cadastrado(a) (Escola › Estrutura da escola).'}</small></label>}

        {r.gestor && laudo && <details className="cartao"><summary>🔒 Laudo (restrito à equipe gestora)</summary>
          <label className="campo">Descrição do laudo<input value={laudo.descricao || ''} onChange={(e) => mudaLaudo({ ...laudo, descricao: e.target.value })} /></label>
          <div className="linha">
            <label className="campo">Data<input type="date" value={laudo.data_laudo || ''} onChange={(e) => mudaLaudo({ ...laudo, data_laudo: e.target.value })} /></label>
            <label className="campo">Profissional<input value={laudo.profissional || ''} onChange={(e) => mudaLaudo({ ...laudo, profissional: e.target.value })} /></label>
          </div>
          <label className="campo">Observação<input value={laudo.observacao || ''} onChange={(e) => mudaLaudo({ ...laudo, observacao: e.target.value })} /></label>
        </details>}

        {SECOES.map((s) => {
          const campos = s.campos.filter((c) => !oculto(s, c) && visivel(c, dados))
          const feito = campos.some((c) => !vazio(dados[c.k]))
          return <details key={s.n} className="cartao pei-secao" open={(s.n >= 7 && s.n <= 11) || !!r.pei?.dados?.['sug_' + s.n]?.trim()}>
            <summary><b>{s.n}. {s.titulo}</b> {status !== 'aprovado' && dados['sug_' + s.n]?.trim() && <span className="selo alerta">💬 Sugestão</span>} {campos.length > 0 && <span className={'selo ' + (feito ? 'ok' : '')}>{feito ? '✓ Preenchida' : s.n >= 12 ? 'No fim do semestre' : 'A preencher'}</span>}</summary>
            {s.dica && <p className="dica">{s.dica}</p>}
            {s.n === 1 && <p>{dados.nome} · Nascimento: {dados.nascimento ? dados.nascimento.split('-').reverse().join('/') + ` (${idade(dados.nascimento)} anos)` : 'não informado no cadastro'} · {dados.turma} · {dados.turno} · {dados.escola}</p>}
            {campos.length < s.campos.filter((c) => visivel(c, dados)).length && <p className="dica">🔒 {campos.length ? 'Os dados de saúde desta seção são restritos' : 'Seção restrita'} à equipe gestora, à secretaria e ao(à) Professor(a) Colaborativo(a) do AEE que acompanha o aluno.</p>}
            <div className="pei-campos">{campos.map((c) => c.tipo === 'habilidades'
              ? <div key={c.k} className="pei-larga"><EscolheHabilidades turma={t} valor={dados.habilidades || []} bloqueado={bloqueado(c)} muda={(v) => mudar({ habilidades: v })} /></div>
              : <div key={c.k} className={c.meia ? '' : 'pei-larga'}><Campo c={{ ...c, titulo: s.titulo }} v={dados[c.k]} bloqueado={bloqueado(c)} muda={(v) => mudar({ [c.k]: v })} /></div>)}</div>
            {/* Sugestões do pedagogo por seção (menos nas restritas, que o professor da turma não vê) */}
            {status !== 'aprovado' && ![2, 3].includes(s.n) && (r.pedagogo
              ? <label className="campo pei-sugestao">💬 Sugestão do pedagogo<textarea rows={2} value={dados['sug_' + s.n] || ''} placeholder="Opcional: o professor vê esta sugestão nesta seção" onChange={(e) => mudar({ ['sug_' + s.n]: e.target.value })} /></label>
              : dados['sug_' + s.n]?.trim() && <p className="pei-sugestao">💬 <b>Sugestão do pedagogo:</b> {dados['sug_' + s.n]}</p>)}
          </details>
        })}

        <StatusSalvo {...auto} />
        <div className="linha">
          <button onClick={() => { setMsg(''); setPrevia('ver') }}>👁 Visualizar, PDF e Word</button>
          {r.pei && ['rascunho', 'devolvido'].includes(status) && <button onClick={pedirEnvio}>{status === 'devolvido' ? 'Reenviar ao pedagogo' : 'Enviar ao pedagogo'}</button>}
        </div>

        {r.pedagogo && ['enviado', 'aprovado'].includes(status) && <div className="cartao decisao">
          <label className="campo">Observações gerais do pedagogo (para devolver, escreva aqui ou deixe sugestões nas seções)<textarea rows={3} value={obs} onChange={(e) => setObs(e.target.value)} /></label>
          <div className="linha">
            {status === 'enviado' && <button onClick={() => mudarStatus('aprovado')}>✓ Aprovar PEI</button>}
            <button className="devolver" onClick={() => mudarStatus('devolvido')}>↩ Devolver para ajustes</button>
          </div>
        </div>}
        {r.historico.length > 0 && <div className="cartao historico"><h3>Histórico do PEI</h3>
          {r.historico.map((h, i) => <div key={i}><span className={'st st-' + h.acao}>{ACAO[h.acao]}</span> {quando(h.em)}{h.nome && <> · {h.nome}</>}{h.observacao && <> · <i>{h.observacao}</i></>}</div>)}</div>}
        {r.gestor && <details className="cartao"><summary>🔒 Quem abriu o laudo e o PEI ({acessos.length})</summary>
          {!acessos.length ? <p className="dica">Nenhum acesso registrado.</p> : <div className="tabela-rolagem"><table className="tab-grade"><thead><tr><th>Pessoa</th><th>Documento</th><th>Data e hora</th></tr></thead>
            <tbody>{acessos.map((x) => <tr key={x.id}><td>{x.perfis?.nome || 'Conta removida'}</td><td>{x.tipo === 'pei' ? 'PEI' : 'Laudo'}</td><td>{quando(x.em)}</td></tr>)}</tbody></table></div>}
        </details>}
      </>}
      {msg && <p className={/^(Erro|Antes|Este aluno)/.test(msg) ? 'aviso' : 'ok'}>{msg}</p>}
      {previa && r && <div className="modal"><div className="modal-caixa">
        <div className="modal-barra nao-imprimir">
          <b>{previa === 'enviar' ? 'Confira o PEI antes de enviar ao pedagogo' : 'Prévia do PEI'}</b>
          <button onClick={baixarPdf}>Baixar em PDF</button>
          <button onClick={() => baixarWord(nomeArq, true)}>Baixar em Word</button>
          {previa === 'enviar' && <button onClick={() => mudarStatus('enviado')}>✓ Confirmar envio</button>}
          <button className="link" onClick={() => setPrevia(null)}>{previa === 'enviar' ? 'Voltar e ajustar' : 'Fechar'}</button>
        </div>
        <DocumentoPei dados={dados} cadastro={r.cadastro} familia={r.familia} ano={ANO_LETIVO} semestre={sem} escola={escola} rede={escola?.redes} status={status} />
      </div></div>}
    </section>
  )
}
