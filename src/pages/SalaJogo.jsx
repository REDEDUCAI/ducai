import { useEffect, useRef, useState } from 'react'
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
  // Só com internet: o registro vira evidência da turma na Aprendizagem (não é nota)
  async function registrar(turma, erros) {
    const { error } = await supabase.from('evidencias').insert(erros.map((e) => ({ turma_id: turma, componente_id: a.componente_id, habilidade: e.habilidade, tipo: 'atividade', nivel: e.nivel,
      texto: `Quiz “${a.titulo}”, DUCAI Sala: a turma errou ${e.erros} de ${e.total} ${e.total === 1 ? 'questão' : 'questões'} desta habilidade.` })))
    if (!error) return true
    return error.code === '42501' ? 'Você não registra a Aprendizagem desta disciplina nesta turma.' : 'Não foi possível registrar: ' + error.message
  }
  return <Jogo registrar={registrar} a={a} qs={qs} jogo={jogo} turmas={turmas} voltar={<Link className="voltar nao-projetar" to="/sala">‹ Voltar para a DUCAI Sala</Link>} irPara={(k) => nav(`/sala/jogar/${id}/${k}`, { replace: true })} />
}

export function Jogo({ a, qs, jogo, turmas, armazem, voltar, irPara, registrar }) {
  const [turma, setTurma] = useTurmaEscolhida()
  const placar = usePlacar(turma, armazem)
  const proj = useProjecao()
  const [nivel, setNivel] = useState('medio')
  const [tempo, setTempo] = useState(0)
  const [mostrar, setMostrar] = useState(true)
  const Tela = TELAS[jogo]
  // Trocar a dificuldade reinicia o jogo: avisa se já houve alguma jogada
  const mexeu = useRef(false)
  useEffect(() => { mexeu.current = false }, [jogo, nivel])
  useEffect(() => { const f = (e) => { if (/^[a-z]$/i.test(e.key) && !/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) mexeu.current = true }; window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f) }, [])
  const trocarNivel = (n) => { if (!mexeu.current || window.confirm('Trocar a dificuldade reinicia o jogo. Continuar?')) setNivel(n) }
  return (
    <section ref={proj.ref} className={'sl-tela' + (proj.on ? ' projetando' : '')}>
      {voltar}
      <div className="linha sl-entre sl-topo"><h2>{JOGOS[jogo].icone} {a.titulo}</h2><button onClick={proj.alternar}>{proj.on ? '✕ Sair da projeção' : '📺 Projetar'}</button></div>
      <div className="linha sl-entre nao-projetar sl-opcoes">
        <div className="sl-jogos">{Object.entries(JOGOS).map(([k, j]) => podeJogar(a, k) && <button key={k} className={k === jogo ? '' : 'link'} aria-pressed={k === jogo} onClick={() => irPara(k)}>{j.icone} {j.nome}</button>)}</div>
        <div className="linha">
          <label className="campo-rotulo">Dificuldade<select value={nivel} onChange={(e) => trocarNivel(e.target.value)}>{Object.entries(NIVEIS).map(([k, n]) => <option key={k} value={k}>{n.nome}</option>)}</select></label>
          {jogo === 'quiz' && <label className="campo-rotulo">Tempo<select value={tempo} onChange={(e) => setTempo(Number(e.target.value))}><option value={0}>Sem tempo</option>{[20, 30, 60, 120, 180].map((t) => <option key={t} value={t}>{t < 60 ? t + ' s' : t / 60 + ' min'}</option>)}</select></label>}
          <SeletorTurma turmas={turmas} turma={turma} onChange={setTurma} />
          {placar.equipes.length > 0 ? <label className="caixa"><input type="checkbox" checked={mostrar} onChange={() => setMostrar(!mostrar)} /> Mostrar placar</label> : placar.pronto && <button className="link" onClick={() => placar.mudar(['A', 'B'].map((x) => ({ nome: 'Equipe ' + x, pontos: 0, alunos: [] })))}>🏆 Jogar em equipes</button>}
        </div>
      </div>
      {mostrar && <Placar placar={placar} />}
      <StatusPlacar placar={placar} />
      {podeJogar(a, jogo) ? <div onClickCapture={() => { mexeu.current = true }} onInputCapture={() => { mexeu.current = true }}><Tela key={jogo + nivel} atividade={a} questoes={qs} nivel={nivel} tempo={tempo} placar={placar}
        registrar={registrar && a.componente_id ? { falta: turma ? '' : 'Para registrar na Aprendizagem, escolha a turma acima.', gravar: (erros) => registrar(turma, erros) } : null} /></div> : <p className="dica">Esta atividade ainda não tem conteúdo suficiente para este jogo.</p>}
    </section>
  )
}
