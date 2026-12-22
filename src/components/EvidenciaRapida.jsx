import { useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAutoSalvar, StatusSalvo } from '../lib/autosalvar'
import { NIVEIS, TIPOS_EVIDENCIA } from '../lib/aprendizagem'

const hoje = () => new Date().toLocaleDateString('sv-SE')
const novo = (i) => ({ id: null, habilidade: i?.habilidade || '', alunos: i?.alunos || [], texto: '', nivel: '', tipo: 'observacao', data: hoje(), intervencao_id: i?.intervencao_id || null })

// Registro rápido de evidência: habilidade, quem e o que foi observado. Salva sozinho assim que houver o mínimo.
// "valor" abre uma evidência já registrada para corrigir.
export default function EvidenciaRapida({ turmaId, compId, linhas, alunos, inicial, valor, onSalvo, onFechar }) {
  const [reg, setReg] = useState(() => (valor ? { ...novo(), ...valor, nivel: valor.nivel || '' } : novo(inicial)))
  const [salvos, setSalvos] = useState(0)
  const pronto = reg.habilidade && reg.texto.trim().length >= 3 && reg.data
  const auto = useAutoSalvar(async () => {
    if (!pronto) return chave.id ? 'escreva o que foi observado' : true
    const d = { habilidade: reg.habilidade, alunos: reg.alunos, texto: reg.texto.trim(), nivel: reg.nivel || null, tipo: reg.tipo, data: reg.data, intervencao_id: reg.intervencao_id }
    // o id fica guardado na chave do registro, para a fila não criar a mesma evidência duas vezes
    if (chave.id) { const { error } = await supabase.from('evidencias').update(d).eq('id', chave.id); if (error) return error.message }
    else { const { data, error } = await supabase.from('evidencias').insert({ ...d, turma_id: turmaId, componente_id: compId }).select('id').single(); if (error) return error.message; chave.id = data.id; setSalvos((n) => n + 1) }
    onSalvo?.()
    return true
  })
  const [chave, setChave] = useState(() => ({ id: valor?.id || null }))
  const muda = (x) => { setReg((r) => ({ ...r, ...x })); auto.agendar() }
  const outra = () => { auto.agora(); setChave({ id: null }); setReg({ ...novo(), habilidade: reg.habilidade, tipo: reg.tipo }) }
  const fechar = () => { auto.agora(); onFechar() }
  const alterna = (id) => muda({ alunos: reg.alunos.includes(id) ? reg.alunos.filter((x) => x !== id) : [...reg.alunos, id] })
  // Primeiro as habilidades já planejadas ou trabalhadas, da mais recente para a mais antiga
  const [usadas, outras] = useMemo(() => {
    const ult = (l) => l.trabalhada.at(-1)?.data || l.planejada.map((p) => p.data || '').sort().at(-1) || ''
    const u = linhas.filter((l) => l.planejada.length || l.trabalhada.length).sort((a, b) => ult(b).localeCompare(ult(a)))
    return [u, linhas.filter((l) => !u.includes(l))]
  }, [linhas])
  const op = (l) => <option key={l.h.c} value={l.h.c}>{l.h.c} · {l.h.t.slice(0, 90)}{l.h.t.length > 90 ? '…' : ''}</option>
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="Registrar evidência">
      <div className="modal-caixa evid-caixa">
        <div className="modal-barra"><b>{valor ? 'Corrigir evidência' : 'Registrar evidência'}</b><StatusSalvo estado={auto.estado === 'salvo' && !chave.id ? '' : auto.estado} erro={auto.erro} /><button onClick={fechar}>Fechar</button></div>
        <label className="campo">Habilidade
          <select value={reg.habilidade} onChange={(e) => muda({ habilidade: e.target.value })}><option value="">Escolha</option>
            {usadas.length > 0 && <optgroup label="Planejadas ou trabalhadas">{usadas.map(op)}</optgroup>}
            <optgroup label="Outras do ano">{outras.map(op)}</optgroup></select></label>
        <div className="campo">Quem
          <div className="chips-alunos">
            <button type="button" className={'ch' + (!reg.alunos.length ? ' on' : '')} aria-pressed={!reg.alunos.length} onClick={() => muda({ alunos: [] })}>Turma toda</button>
            {alunos.map((a) => <button type="button" key={a.id} className={'ch' + (reg.alunos.includes(a.id) ? ' on' : '')} aria-pressed={reg.alunos.includes(a.id)} onClick={() => alterna(a.id)}>{a.numero ? a.numero + '. ' : ''}{a.nome}</button>)}
          </div>
          <small className="dica">{reg.alunos.length ? `${reg.alunos.length} aluno(s) marcado(s): um único registro vale para todos.` : 'Toque nos nomes para registrar para um aluno ou um grupo.'}</small>
        </div>
        <label className="campo">O que você observou
          <textarea rows={3} maxLength={2000} value={reg.texto} onChange={(e) => muda({ texto: e.target.value })} onBlur={auto.agora} placeholder="Ex.: resolveu a situação-problema com estratégia própria e explicou o raciocínio." /></label>
        <p className="dica">Escreva só o que é pedagógico. Não registre dados de saúde nem de família.</p>
        <div className="campo">Como está a aprendizagem (opcional, não é nota)
          <div className="chips-alunos">{Object.entries(NIVEIS).map(([k, v]) => <button type="button" key={k} className={'ch' + (reg.nivel === k ? ' on' : '')} aria-pressed={reg.nivel === k} onClick={() => muda({ nivel: reg.nivel === k ? '' : k })}>{v}</button>)}</div></div>
        <div className="linha">
          <label className="campo">Tipo<select value={reg.tipo} onChange={(e) => muda({ tipo: e.target.value })}>{Object.entries(TIPOS_EVIDENCIA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label className="campo">Data<input type="date" max={hoje()} value={reg.data} onChange={(e) => muda({ data: e.target.value })} /></label>
        </div>
        {!pronto && <p className="dica">Salva sozinho quando houver habilidade e observação.</p>}
        <div className="linha">{!valor && <button className="verde" disabled={!pronto} onClick={outra}>＋ Registrar outra</button>}<button onClick={fechar}>Concluir</button>{salvos > 0 && <span className="dica">{salvos} registrada(s) agora</span>}</div>
      </div>
    </div>
  )
}
