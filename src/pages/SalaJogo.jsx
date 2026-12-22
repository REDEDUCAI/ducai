import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { JOGOS, NIVEIS, podeJogar } from '../lib/sala'
import { Placar, SeletorTurma, StatusPlacar, usePlacar, useTurmaEscolhida, useTurmas } from '../components/sala/placar'
import Quiz from '../components/sala/Quiz'
import Forca from '../components/sala/Forca'
import Cruzadinha from '../components/sala/Cruzadinha'
import RoletaPalavras from '../components/sala/RoletaPalavras'
import { useProjecao } from '../lib/projecao'
import '../components/sala/sala.css'

const TELAS = { quiz: Quiz, forca: Forca, cruzadinha: Cruzadinha, roleta: RoletaPalavras }

export default function SalaJogo() {
  const { id, jogo } = useParams()
  const nav = useNavigate()
  const { perfil } = useSessao()
  const turmas = useTurmas(perfil)
  const [a, setA] = useState(null)
  const [qs, setQs] = useState([])
  useEffect(() => {
    supabase.from('sala_atividades').select('*').eq('id', id).maybeSingle().then(async ({ data }) => {
      if (data?.questoes.length) { const r = await supabase.from('questoes').select('*').in('id', data.questoes); setQs((r.data || []).filter((q) => q.formato !== 'aberta')) }
      setA(data || false)
    })
  }, [id])
  if (a === null) return <p className="centro">Carregando...</p>
  if (!a || !JOGOS[jogo]) return <p>Atividade não encontrada. <Link className="botao" to="/sala">Voltar para a DUCAI Sala</Link></p>
  return <Jogo a={a} qs={qs} jogo={jogo} turmas={turmas} voltar={<Link className="voltar nao-projetar" to="/sala">‹ Voltar para a DUCAI Sala</Link>} irPara={(k) => nav(`/sala/jogar/${id}/${k}`, { replace: true })} />
}

export function Jogo({ a, qs, jogo, turmas, armazem, voltar, irPara }) {
  const [turma, setTurma] = useTurmaEscolhida()
  const placar = usePlacar(turma, armazem)
  const proj = useProjecao()
  const [nivel, setNivel] = useState('medio')
  const [tempo, setTempo] = useState(0)
  const [mostrar, setMostrar] = useState(true)
  const Tela = TELAS[jogo]
  return (
    <section ref={proj.ref} className={'sl-tela' + (proj.on ? ' projetando' : '')}>
      {voltar}
      <div className="linha sl-entre sl-topo"><h2>{JOGOS[jogo].icone} {a.titulo}</h2><button onClick={proj.alternar}>{proj.on ? '✕ Sair da projeção' : '📺 Projetar'}</button></div>
      <div className="linha sl-entre nao-projetar sl-opcoes">
        <div className="sl-jogos">{Object.entries(JOGOS).map(([k, j]) => podeJogar(a, k) && <button key={k} className={k === jogo ? '' : 'link'} aria-pressed={k === jogo} onClick={() => irPara(k)}>{j.icone} {j.nome}</button>)}</div>
        <div className="linha">
          <label className="campo-rotulo">Dificuldade<select value={nivel} onChange={(e) => setNivel(e.target.value)}>{Object.entries(NIVEIS).map(([k, n]) => <option key={k} value={k}>{n.nome}</option>)}</select></label>
          {jogo === 'quiz' && <label className="campo-rotulo">Tempo<select value={tempo} onChange={(e) => setTempo(Number(e.target.value))}><option value={0}>Sem tempo</option>{[20, 30, 60, 120, 180].map((t) => <option key={t} value={t}>{t < 60 ? t + ' s' : t / 60 + ' min'}</option>)}</select></label>}
          <SeletorTurma turmas={turmas} turma={turma} onChange={setTurma} />
          {placar.equipes.length > 0 ? <label className="caixa"><input type="checkbox" checked={mostrar} onChange={() => setMostrar(!mostrar)} /> Mostrar placar</label> : placar.pronto && <button className="link" onClick={() => placar.mudar(['A', 'B'].map((x) => ({ nome: 'Equipe ' + x, pontos: 0, alunos: [] })))}>🏆 Jogar em equipes</button>}
        </div>
      </div>
      {mostrar && <Placar placar={placar} />}
      <StatusPlacar placar={placar} />
      {podeJogar(a, jogo) ? <Tela key={jogo + nivel} atividade={a} questoes={qs} nivel={nivel} tempo={tempo} placar={placar} /> : <p className="dica">Esta atividade ainda não tem conteúdo suficiente para este jogo.</p>}
    </section>
  )
}
