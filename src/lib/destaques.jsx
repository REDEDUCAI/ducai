// Destaques da semana no plano semanal (marcados pelo professor) e usados na Agenda da turma
export const DESTAQUES = [
  { tipo: 'conteudo_novo', nome: 'Conteúdo novo', icone: '📘', cor: '#1f6feb' },
  { tipo: 'revisao', nome: 'Revisão para avaliação', icone: '🔁', cor: '#8250df' },
  { tipo: 'avaliacao', nome: 'Avaliação (prova)', icone: '📝', cor: '#cf222e', data: true, alerta: true },
  { tipo: 'trabalho', nome: 'Trabalho (entrega ou apresentação)', icone: '📂', cor: '#bf8700', data: true },
  { tipo: 'atividade_avaliativa', nome: 'Atividade avaliativa', icone: '✅', cor: '#1a7f37', data: true },
  { tipo: 'recuperacao_paralela', nome: 'Recuperação paralela', icone: '🎯', cor: '#cf222e', data: true, alerta: true },
]
export const destaqueDe = (t) => DESTAQUES.find((d) => d.tipo === t)
const fmt = (s) => (s ? s.split('-').reverse().slice(0, 2).join('/') : '')
const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
export const diaSemana = (s) => (s ? DIAS[new Date(s + 'T12:00:00').getDay()] : '')

// Quadro de marcação no plano semanal
export function QuadroDestaques({ valor = [], onChange, semana, fimSemana, somenteLeitura }) {
  // Destaques gerados pela marcação da aula (x.aula) ficam só para leitura aqui
  const tem = (t) => valor.find((x) => x.tipo === t && !x.aula)
  const alterna = (d) => onChange(tem(d.tipo) ? valor.filter((x) => x.tipo !== d.tipo || x.aula) : [...valor, { tipo: d.tipo, data: '', descricao: '' }])
  const muda = (t, k, v) => onChange(valor.map((x) => (x.tipo === t && !x.aula ? { ...x, [k]: v } : x)))
  return (
    <fieldset className="cartao destaques">
      <legend>Destaques da semana <small>(aparecem na Agenda da turma)</small></legend>
      <div className="linha">{DESTAQUES.map((d) => (
        <button type="button" key={d.tipo} disabled={somenteLeitura} className={tem(d.tipo) ? 'chip ativo' : 'chip'} style={tem(d.tipo) ? { background: d.cor, borderColor: d.cor } : { borderColor: d.cor, color: d.cor }} onClick={() => alterna(d)}>{d.icone} {d.nome}</button>
      ))}</div>
      {valor.map((x, i) => { const d = destaqueDe(x.tipo); return x.aula ? (
        <div key={i} className="linha"><b style={{ color: d.cor }}>{textoDestaque(x)}</b><small className="dica">(marcado na aula)</small></div>
      ) : (
        <div key={i} className="linha">
          <b style={{ color: d.cor, minWidth: 200 }}>{d.icone} {d.nome}</b>
          {d.data && <label className="campo">Data *<input type="date" min={semana} max={fimSemana} value={x.data || ''} disabled={somenteLeitura} onChange={(e) => muda(x.tipo, 'data', e.target.value)} /></label>}
          <label className="campo" style={{ flex: 1 }}>{d.data ? 'O que cai / o que levar' : 'Detalhe (opcional)'}<input value={x.descricao || ''} disabled={somenteLeitura} onChange={(e) => muda(x.tipo, 'descricao', e.target.value)} /></label>
        </div>) })}
    </fieldset>
  )
}
export const destaquesValidos = (v = []) => v.every((x) => !destaqueDe(x.tipo)?.data || x.data)
export const textoDestaque = (x) => `${destaqueDe(x.tipo)?.icone} ${destaqueDe(x.tipo)?.nome}${x.data ? ` · ${diaSemana(x.data)}, ${fmt(x.data)}` : ''}${x.descricao ? `: ${x.descricao}` : ''}`

// Destaques gerados pelas aulas marcadas como Avaliação ou Recuperação paralela (vão para a Agenda)
export const destaquesDasAulas = (destaques = [], aulas = []) => [
  ...destaques.filter((x) => !x.aula),
  ...aulas.filter((a) => a.marca && a.data).map((a) => ({ tipo: a.marca, data: a.data, aula: true, descricao: a.marca_texto || '' })),
]
