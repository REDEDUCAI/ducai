import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { CORES, nomeCurto, sortearEquipes } from '../lib/sala'
import Roda from '../components/sala/Roda'
import { SeletorTurma, StatusPlacar, usePlacar, useTurmaEscolhida, useTurmas } from '../components/sala/placar'
import { useProjecao } from '../lib/projecao'
import '../components/sala/sala.css'

// Roleta da turma e equipes com placar. Nomes digitados ficam só nesta aba e somem quando ela é fechada:
// o banco recebe apenas a posição na lista (n0, n1...), nunca o nome.
const alunosOnline = (turma) => supabase.from('alunos').select('id,nome,numero').eq('turma_id', turma).eq('ativo', true).order('numero').then(({ data }) => data || [])

export default function SalaTurma() {
  const { perfil } = useSessao()
  const [sp, setSp] = useSearchParams()
  const turmas = useTurmas(perfil)
  return <TurmaTela ver={sp.get('ver') === 'equipes' ? 'equipes' : 'roleta'} irPara={(k) => setSp(k === 'roleta' ? {} : { ver: k }, { replace: true })} turmas={turmas} buscarAlunos={alunosOnline} voltar={<Link className="voltar nao-projetar" to="/sala">‹ Voltar para a DUCAI Sala</Link>} />
}

export function TurmaTela({ ver, irPara, turmas, buscarAlunos, armazem, voltar }) {
  const [turma, setTurma] = useTurmaEscolhida()
  const placar = usePlacar(turma, armazem)
  const proj = useProjecao()
  const [alunos, setAlunos] = useState([])
  const [texto, setTexto] = useState(sessionStorage.getItem('ducai-sala-nomes') || '')
  const [ausentes, setAusentes] = useState([])
  const [feitos, setFeitos] = useState([])
  const [semRepetir, setSemRepetir] = useState(true)
  const [saiu, setSaiu] = useState(null)
  const [n, setN] = useState(4)
  useEffect(() => {
    setAusentes([]); setFeitos([]); setUltimo(null); setSaiu(null); setAlunos([])
    if (!turma) return
    let vale = true
    buscarAlunos(turma).then((l) => vale && setAlunos(l))
    return () => { vale = false }
  }, [turma])
  const todos = turma ? alunos : texto.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 60).map((nome, i) => ({ id: 'n' + i, nome }))
  const presentes = todos.filter((a) => !ausentes.includes(a.id))
  // Quem acabou de sair fica na roda até o próximo giro, para a seta continuar em cima do nome
  const [ultimo, setUltimo] = useState(null)
  const livres = semRepetir ? presentes.filter((a) => !feitos.includes(a.id)) : presentes
  const naRoda = semRepetir ? presentes.filter((a) => !feitos.includes(a.id) || a.id === ultimo) : presentes
  const escolher = () => { if (!livres.length) return null; setUltimo(null); return { i: Math.floor(Math.random() * livres.length), n: livres.length } }
  const nome = (id) => todos.find((a) => a.id === id)?.nome
  const eqs = placar.equipes
  const dentro = eqs.flatMap((e) => e.alunos || [])
  const semEquipe = todos.filter((a) => !dentro.includes(a.id))
  const mudarEq = (i, c) => placar.mudar(eqs.map((e, j) => (j === i ? { ...e, ...c } : e)))
  const mover = (id, para) => placar.mudar(eqs.map((e, j) => ({ ...e, alunos: [...(e.alunos || []).filter((x) => x !== id), ...(j === para ? [id] : [])] })))
  const sortear = () => { if (eqs.length && !window.confirm('Sortear de novo? As equipes e os pontos atuais serão substituídos.')) return; placar.mudar(sortearEquipes(presentes.map((a) => a.id), n)) }
  return (
    <section ref={proj.ref} className={'sl-tela' + (proj.on ? ' projetando' : '')}>
      {voltar}
      <div className="linha sl-entre sl-topo"><h2>{ver === 'roleta' ? '🎡 Roleta da turma' : '🏆 Equipes e placar'}</h2><button onClick={proj.alternar}>{proj.on ? '✕ Sair da projeção' : '📺 Projetar'}</button></div>
      <div className="linha sl-entre nao-projetar sl-opcoes">
        <div className="sl-jogos">{[['roleta', '🎡 Roleta'], ['equipes', '🏆 Equipes']].map(([k, t]) => <button key={k} className={k === ver ? '' : 'link'} aria-pressed={k === ver} onClick={() => irPara(k)}>{t}</button>)}</div>
        <SeletorTurma turmas={turmas} turma={turma} onChange={setTurma} />
      </div>
      {!turma && <label className="campo nao-projetar">Nomes ou itens, um por linha (ficam só nesta aba)<textarea rows={4} value={texto} onChange={(e) => { setTexto(e.target.value); sessionStorage.setItem('ducai-sala-nomes', e.target.value) }} placeholder={'Ana\nBruno\nCarla'} /></label>}
      {turma && !alunos.length && <p className="dica">Esta turma ainda não tem alunos cadastrados.</p>}
      {todos.length > 0 && <details className="nao-projetar"><summary>Marcar quem faltou ({ausentes.length})</summary><div className="sl-chips">{todos.map((a) => <button key={a.id} className={ausentes.includes(a.id) ? 'fora' : ''} aria-pressed={ausentes.includes(a.id)} onClick={() => setAusentes(ausentes.includes(a.id) ? ausentes.filter((x) => x !== a.id) : [...ausentes, a.id])}>{a.nome}</button>)}</div></details>}

      {ver === 'roleta' && todos.length > 0 && <div className="sl-jogo">
        {saiu && <p className="sl-sorteado" role="status">{saiu}</p>}
        {naRoda.length > 0 && <Roda itens={naRoda.map((a) => nomeCurto(a.nome))} escolher={escolher} travada={!livres.length} aoParar={(i) => { const a = naRoda[i]; if (!a) return; setSaiu(a.nome); setUltimo(a.id); setFeitos([...feitos.filter((x) => x !== a.id), a.id]) }} />}
        {!livres.length && presentes.length > 0 && <div className="sl-fim"><b className="ok">Todos já participaram!</b></div>}
        <div className="linha sl-centro"><label className="caixa"><input type="checkbox" checked={semRepetir} onChange={() => setSemRepetir(!semRepetir)} /> Não repetir até todos participarem</label>
          {semRepetir && <span className="dica">{livres.length === 1 ? 'Falta 1' : `Faltam ${livres.length}`} de {presentes.length}</span>}
          <button className="link" disabled={!feitos.length} onClick={() => { setFeitos([]); setUltimo(null); setSaiu(null) }}>Recomeçar o sorteio</button></div>
      </div>}

      {ver === 'equipes' && <>
        <div className="linha nao-projetar sl-opcoes">
          <label className="campo-rotulo">Quantas equipes<select value={n} onChange={(e) => setN(Number(e.target.value))}>{[2, 3, 4, 5, 6, 7, 8].map((x) => <option key={x}>{x}</option>)}</select></label>
          <button className="verde" disabled={presentes.length < n || !placar.pronto} onClick={sortear}>🎲 Sortear equipes</button>
          <button className="link" disabled={eqs.length >= 8 || !placar.pronto} onClick={() => placar.mudar([...eqs, { nome: 'Equipe ' + 'ABCDEFGH'[eqs.length], pontos: 0, alunos: [] }])}>+ Equipe sem sorteio</button>
          <button className="link" disabled={!eqs.length} onClick={() => placar.mudar(eqs.map((e) => ({ ...e, pontos: 0 })))}>Zerar pontos</button>
          <StatusPlacar placar={placar} />
        </div>
        <div className="sl-equipes">{eqs.map((e, i) => (
          <div key={i} className="cartao" style={{ '--cor': CORES[i] }}>
            <input value={e.nome} maxLength={30} onChange={(x) => mudarEq(i, { nome: x.target.value })} aria-label="Nome da equipe" />
            <div className="sl-pontos"><button onClick={() => placar.pontuar(i, -1)} aria-label={'Tirar 1 ponto de ' + e.nome}>−</button><strong>{e.pontos || 0}</strong><button onClick={() => placar.pontuar(i, 1)} aria-label={'Dar 1 ponto a ' + e.nome}>+</button></div>
            <ul>{(e.alunos || []).filter(nome).map((id) => <li key={id}><span>{nome(id)}</span><select className="nao-projetar" value={i} onChange={(x) => mover(id, Number(x.target.value))} aria-label={'Mudar a equipe de ' + nome(id)}>{eqs.map((q, k) => <option key={k} value={k}>{q.nome}</option>)}<option value={-1}>Sem equipe</option></select></li>)}</ul>
            <button className="link nao-projetar" onClick={() => placar.mudar(eqs.filter((_, j) => j !== i))}>Excluir equipe</button>
          </div>))}</div>
        {!eqs.length && placar.pronto && <p className="dica">Sorteie as equipes ou crie uma a uma. Os pontos aparecem também nos jogos.</p>}
        {eqs.length > 0 && semEquipe.length > 0 && <div className="nao-projetar"><h3>Sem equipe</h3><div className="linha">{semEquipe.map((a) => <label key={a.id} className="caixa">{a.nome} <select value="" onChange={(x) => mover(a.id, Number(x.target.value))} aria-label={'Escolher a equipe de ' + a.nome}><option value="">Escolha</option>{eqs.map((q, k) => <option key={k} value={k}>{q.nome}</option>)}</select></label>)}</div></div>}
      </>}
    </section>
  )
}
