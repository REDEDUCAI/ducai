import { useEffect, useRef, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useAutoSalvar, StatusSalvo } from '../../lib/autosalvar'
import { useOpcoes } from '../../lib/opcoes'
import { CORES } from '../../lib/sala'

// Turmas do professor, sem repetir por disciplina
export function useTurmas(perfil) {
  const { opcoes } = useOpcoes(perfil)
  return opcoes && [...new Map(opcoes.map((o) => [o.turma.id, o.turma])).values()]
}
// Última turma usada na Sala, só enquanto a aba estiver aberta
export function useTurmaEscolhida() {
  const [turma, setTurma] = useState(sessionStorage.getItem('ducai-sala-turma') || '')
  return [turma, (t) => { sessionStorage.setItem('ducai-sala-turma', t); setTurma(t) }]
}
export const SeletorTurma = ({ turmas, turma, onChange, vazio = 'Sem turma' }) => (
  <label className="campo-rotulo">Turma<select value={turma} onChange={(e) => onChange(e.target.value)}><option value="">{vazio}</option>{(turmas || []).map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}</select></label>
)

// Equipes e pontos: salvam sozinhos, separados por turma
const armazemOnline = {
  ler: async (turma) => { const q = supabase.from('sala_placares').select('equipes'); return (await (turma ? q.eq('turma_id', turma) : q.is('turma_id', null)).maybeSingle()).data?.equipes || [] },
  gravar: async (turma, equipes) => { const { error } = await supabase.from('sala_placares').upsert({ turma_id: turma || null, equipes, atualizado_em: new Date().toISOString() }, { onConflict: 'autor_id,turma_id' }); return error ? 'confira a internet' : true },
}
export function usePlacar(turma, armazem = armazemOnline) {
  const [equipes, setEquipes] = useState([])
  const [vez, setVez] = useState(0)
  const [pronto, setPronto] = useState(false)
  // Cada mudança fica guardada com a sua turma: trocar de turma logo depois não perde o ponto nem mexe no outro placar
  const fila = useRef(new Map())
  const salvo = useAutoSalvar(async () => {
    for (const [t, l] of [...fila.current]) {
      const r = await armazem.gravar(t, l)
      if (r !== true) return r
      if (fila.current.get(t) === l) fila.current.delete(t)
    }
    return true
  }, 500)
  useEffect(() => {
    let vale = true
    setPronto(false); setVez(0); setEquipes([])
    salvo.agora()
    ;(fila.current.has(turma) ? Promise.resolve(fila.current.get(turma)) : armazem.ler(turma)).then((l) => { if (vale) { setEquipes(l); setPronto(true) } }).catch(() => {})
    return () => { vale = false }
  }, [turma])
  const mudar = (l) => { fila.current.set(turma, l); setEquipes(l); if (vez >= l.length) setVez(0); salvo.agendar() }
  const pontuar = (i, n) => mudar(equipes.map((e, j) => (j === i ? { ...e, pontos: Math.max(0, (e.pontos || 0) + n) } : e)))
  return { equipes, mudar, pontuar, vez, setVez, pronto, salvo, proxima: () => equipes.length && setVez((vez + 1) % equipes.length), daVez: equipes[vez] }
}
export const StatusPlacar = ({ placar }) => <StatusSalvo estado={placar.salvo.estado} erro={placar.salvo.erro} />

// Placar dos jogos: tocar na equipe passa a vez para ela
export function Placar({ placar }) {
  if (!placar.equipes.length) return null
  return (
    <div className="sl-placar">
      {placar.equipes.map((e, i) => (
        <div key={i} className={'sl-equipe' + (i === placar.vez ? ' vez' : '')} style={{ '--cor': CORES[i] }}>
          <button className="sl-eq-nome" onClick={() => placar.setVez(i)} title="Passar a vez para esta equipe">{i === placar.vez && '▶ '}{e.nome}</button>
          <button onClick={() => placar.pontuar(i, -1)} aria-label={'Tirar 1 ponto de ' + e.nome}>−</button>
          <strong>{e.pontos || 0}</strong>
          <button onClick={() => placar.pontuar(i, 1)} aria-label={'Dar 1 ponto a ' + e.nome}>+</button>
        </div>))}
    </div>
  )
}
// Depois do acerto: ponto para a equipe da vez com um toque
// Vale um toque só por acerto: quem chama guarda em `dado` o nome da equipe que já recebeu
export const PontoDaVez = ({ placar, dado, aoDar }) => !placar.daVez ? null : <button className="verde" disabled={!!dado} onClick={() => { placar.pontuar(placar.vez, 1); aoDar(placar.daVez.nome) }}>{dado ? `✓ Ponto dado a ${dado}` : `+1 para ${placar.daVez.nome}`}</button>
