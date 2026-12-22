import { useEffect, useId, useState } from 'react'
import { carregarBncc } from '../lib/bncc'
import { METODOLOGIAS } from '../lib/modelo'
import { CampoAuto } from '../lib/autosalvar'

// Quadro da semana: uma linha por habilidade. Código, eixo temático e texto vêm do currículo (sem repetir o código no texto).
// Ordem: código · eixo · habilidade · objeto de conhecimento · conteúdo · metodologia · observações · avaliação (ou paralela, opcional).
// No plano semanal tudo é editável (editar); em Diário › Conteúdos só conteúdo e observações (editarDiario, salva sozinho).
export const linhasDoQuadro = (codigos, quadro) => (codigos || []).map((c) => ({ c, metodologia: '', conteudo: '', observacao: '', ...(quadro || []).find((q) => q.c === c) }))

export default function QuadroSemana({ avaliacoes = [], niv = [], semDiario, componente, codigos, quadro, editar, editarDiario, onChange, salvarCampo }) {
  const [cur, setCur] = useState([])
  const lista = useId()
  useEffect(() => { if (componente) carregarBncc(componente).then((b) => setCur(b || [])) }, [componente])
  const linhas = linhasDoQuadro(codigos, quadro)
  const hab = (c) => cur.find((x) => x.c === c)
  const texto = (c) => (hab(c)?.t || '').replace(new RegExp('^\\(?' + c.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&') + '\\)?\\s*[-–:]?\\s*'), '')
  const muda = (c, k, v) => onChange(linhas.map((l) => (l.c === c ? { ...l, [k]: v } : l)))
  if (!linhas.length) return <p className="dica">Escolha as habilidades da semana para montar o quadro.</p>
  return (
    <div className="rolagem"><table className="quadro-semana em-cartoes">
      <thead><tr><th>Código</th><th>Eixo temático</th><th>Habilidade</th><th>Objeto de conhecimento</th><th>Conteúdo</th><th>Metodologia</th><th>Observações</th><th>Avaliação</th></tr></thead>
      <tbody>{linhas.map((l) => (
        <tr key={l.c}>
          <td className="qs-cod">{l.c}{niv.includes(l.c) && <span className="qs-niv" title="Habilidade do bloco de nivelamento">N</span>}</td>
          <td className="qs-eixo">{hab(l.c)?.u || '—'}</td>
          <td className="qs-txt">{texto(l.c) || <span className="dica">Carregando...</span>}</td>
          <td className="qs-obj">{hab(l.c)?.o || '—'}</td>
          <td className="qs-cont">{editar
            ? <textarea rows={2} value={l.conteudo} placeholder={semDiario ? '' : 'Pode completar depois em Diário › Conteúdos'} onChange={(e) => muda(l.c, 'conteudo', e.target.value)} />
            : editarDiario ? <CampoAuto valor={l.conteudo} rows={2} salvar={(v) => salvarCampo(l.c, 'conteudo', v)} placeholder="Conteúdo aplicado" />
              : l.conteudo || '—'}</td>
          <td className="qs-met">{editar
            ? <><input list={lista} value={l.metodologia} placeholder="Digite ou escolha" onChange={(e) => muda(l.c, 'metodologia', e.target.value)} /></>
            : l.metodologia || '—'}</td>
          <td className="qs-obs">{editar
            ? <textarea rows={2} value={l.observacao} placeholder="Opcional" onChange={(e) => muda(l.c, 'observacao', e.target.value)} />
            : editarDiario ? <CampoAuto valor={l.observacao} rows={2} salvar={(v) => salvarCampo(l.c, 'observacao', v)} placeholder="Opcional" />
              : l.observacao || ''}</td>
          <td className="qs-av">{editar || editarDiario
            ? <select value={l.marca || ''} onChange={(e) => (editar ? muda(l.c, 'marca', e.target.value) : salvarCampo(l.c, 'marca', e.target.value))}><option value=""></option><option>Avaliação</option><option>Avaliação paralela</option></select>
            : l.marca || ''}
            {l.marca === 'Avaliação' && (editar && avaliacoes.length
              ? <select value={l.marca_av || ''} title="Qual avaliação do plano de ensino" onChange={(e) => muda(l.c, 'marca_av', e.target.value)}><option value="">Qual avaliação?</option>{avaliacoes.map((a) => <option key={a}>{a}</option>)}</select>
              : l.marca_av ? <small className="dica"><br />{l.marca_av}</small> : editar ? <small className="dica"><br />Sem avaliações no plano de ensino</small> : null)}</td>
        </tr>
      ))}</tbody>
      {editar && <tfoot><tr><td colSpan={8}><datalist id={lista}>{METODOLOGIAS.map((m) => <option key={m} value={m} />)}</datalist></td></tr></tfoot>}
    </table></div>
  )
}
