import { linhasDaRede } from '../lib/timbre'
import { Fragment } from 'react'
import { MISSAO } from '../lib/marca'
import { SECOES, ASSINATURAS, idade } from '../lib/pei'

// Documento do PEI no modelo da rede (mesmo conteúdo na prévia, no PDF e no Word)
const X = (sim) => <span style={{ whiteSpace: 'nowrap' }}>{sim ? '(\u00a0X\u00a0)' : '(\u00a0\u00a0\u00a0)'}</span>
const linhas = (t) => (t || '').split('\n').map((l, i) => <div key={i}>{l || ' '}</div>)
const TAB = { border: '1', cellSpacing: '0', width: '100%' } // o Word e o LibreOffice leem estes atributos
const data = (d) => (d ? d.split('-').reverse().join('/') : '____/____/______')
const url = (l) => (l.startsWith('data:') || l.startsWith('http') ? l : location.origin + l)

function Valor({ c, v }) {
  if (c.tipo === 'simnao') return <>{X(v === 'nao')}{'\u00a0Não \u00a0 '}{X(v === 'sim')}{'\u00a0Sim'}</>
  if (c.tipo === 'data') return data(v)
  if (c.tipo === 'unico' || c.tipo === 'varios') return c.opcoes.map((o) => <div key={o}>{X(c.tipo === 'unico' ? v === o : (v || []).includes(o))} {o}</div>)
  if (c.tipo === 'habilidades') return (v || []).map((h) => <div key={h.c}><b>({h.c})</b> {h.t}</div>)
  return c.tipo === 'area' ? linhas(v) : v
}

// Campos marcados como "meia" dividem a linha de dois em dois
function emLinhas(campos) {
  const r = []
  campos.forEach((c) => { const u = r[r.length - 1]; if (c.meia && u?.length === 1 && u[0].meia) u.push(c); else r.push([c]) })
  return r
}

export default function DocumentoPei({ dados: d, cadastro, familia, ano, semestre, escola, rede, status }) {
  const logo = rede?.logo_cabecalho || rede?.logo
  const n = idade(d.nascimento || cadastro.nascimento)
  const oculto = (s, c) => !familia && (s.restrita || c.restrito)
  return (
    <div className="pdf pei-doc" id="documento-plano">
      <table className="pei-cab"><tbody><tr>
        <td>{logo && <img src={url(logo)} alt="Logo da rede" height="60" />}</td>
        <td style={{ textAlign: 'right' }}>{rede?.municipio === 'Guarapari' && <img src={url('/redes/guarapari-educacao-especial.png')} alt="Educação Especial" height="60" width="60" />}</td>
      </tr></tbody></table>
      <p className="faixa-titulo">PLANO EDUCACIONAL INDIVIDUALIZADO – (PEI)<br />{ano} - PARCIAL</p>
      {SECOES.map((s) => (
        <table key={s.n} {...TAB}><tbody>
          <tr><th colSpan={2} className="faixa">{s.n} – {s.titulo.toUpperCase()}</th></tr>
          {s.n === 1 && <>
            <tr><td colSpan={2}><b>Nome completo:</b> {d.nome || cadastro.nome}</td></tr>
            <tr><td><b>Data de nascimento:</b> {data(d.nascimento || cadastro.nascimento)}</td><td><b>Idade:</b> {n !== null && n + ' anos'}</td></tr>
          </>}
          {s.dica && <tr><td colSpan={2}><i>{s.dica}</i></td></tr>}
          {s.restrita && !familia ? <tr><td colSpan={2}>Informação restrita à equipe gestora, à secretaria e ao(à) Professor(a) Colaborativo(a) do AEE.</td></tr>
            : emLinhas(s.campos).map((l) => <Fragment key={l[0].k}>
              {l[0].k === 'professor_especializado' && <>
                <tr><td colSpan={2}><b>Escola:</b> {d.escola || cadastro.escola}</td></tr>
                <tr><td><b>Turma/Série:</b> {d.turma || cadastro.turma}</td><td><b>Turno:</b> {d.turno || cadastro.turno}</td></tr>
              </>}
              <tr>{l.map((c) => <td key={c.k} colSpan={l.length === 1 ? 2 : 1} className={c.tipo === 'area' ? 'pei-area' : ''}>
                {c.t && <b>{c.t}{c.t.endsWith('?') ? '' : ':'} </b>}{oculto(s, c) ? 'informação restrita' : <Valor c={c} v={d[c.k]} />}</td>)}</tr>
            </Fragment>)}
          {s.n === 1 && <>
            <tr><td colSpan={2}><b>Semestre:</b> 1º {X(semestre === 1)}{' \u00a0 '}2º {X(semestre === 2)}</td></tr>
          </>}
        </tbody></table>
      ))}
      <table className="pei-assina" {...TAB}><tbody>{ASSINATURAS.map((a) => <tr key={a}><td>Assinatura do {a}:</td></tr>)}</tbody></table>
      <p>{rede?.municipio || 'Guarapari'}, __________ de __________________________________ de __________________</p>
      {status !== 'aprovado' && <p className="pdf-aprov">PEI ainda não aprovado pelo pedagogo.</p>}
      <p className="pei-rodape">{linhasDaRede(rede).at(-1)} – EDUCAÇÃO ESPECIAL {ano}</p>
      <p className="pdf-rodape" style={{ textAlign: 'center' }}>Documento sigiloso: contém dados pessoais sensíveis (LGPD, art. 11). Gerado pela DUCAI em {new Date().toLocaleDateString('pt-BR')} · Uma rede de inteligência humanizada para a educação.<br />Nossa missão: {MISSAO}</p>
    </div>
  )
}
