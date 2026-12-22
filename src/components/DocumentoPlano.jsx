import { MISSAO } from '../lib/marca'
import { usaTimbre, linhasDaRede, NOTA_AUTONOMO } from '../lib/timbre'
import { RECURSOS_TEC, METODOLOGIAS, areaDo, PONTOS_TRIMESTRE, MAX_AVALIACOES } from '../lib/modelo'
import { nivelDaTurma, etapaDaTurma, ehEja } from '../lib/ano'
import { doTrimestre } from '../lib/bncc'
import { BASE_LEGAL, NOME_ERER } from '../lib/erer'

// Documento do Plano de Ensino (mesmo conteúdo na prévia, no PDF e no Word)
const CX = { display: 'inline-block', width: '14px', height: '14px', lineHeight: '14px', border: '1.5px solid #333', textAlign: 'center', fontSize: '11px', fontWeight: 'bold', verticalAlign: 'middle', marginRight: '4px' }
const C = (sim) => <span className="cxm" style={{ ...CX, background: sim ? '#b3b3b3' : '#fff' }}>{sim ? '✓' : ' '}</span>
const linhas = (t) => (t || '').split('\n').map((l, i) => <div key={i}>{l || ' '}</div>)
const quando = (d) => new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).replace(',', ' às')

function Caixas({ itens, valor, outro }) {
  const extra = valor.find((v) => v.startsWith(outro + ': '))
  return (
    <>
      {itens.map((i) => <div key={i}>{C(valor.includes(i))} {i}</div>)}
      <div>{C(!!extra)} {outro}. Especifique: {extra ? extra.slice(outro.length + 2) : '______________________'}</div>
    </>
  )
}

export default function DocumentoPlano({ d, bncc }) {
  const ano = nivelDaTurma(d.turmas)
  const habs = bncc.filter((h) => d.habilidades.includes(h.c) && (!ano || h.a.includes(ano))).map((h) => doTrimestre(h, d.trimestre))
  const turno = d.turmas.turno || ''
  const rede = d.turmas.escolas?.redes
  const propria = !!d.turmas.dono_id
  const timbre = usaTimbre(d.turmas)
  const [l1, l2] = linhasDaRede(rede)
  const total = PONTOS_TRIMESTRE[d.trimestre]
  const soma = (d.avaliacoes || []).reduce((s, a) => s + (Number(a.pontos) || 0), 0)
  return (
    <div className="pdf" id="documento-plano">
      <table className="pdf-cab"><tbody><tr>
        {timbre && rede?.logo && <td className="pdf-cab-logo"><img src={rede.logo.startsWith('data:') ? rede.logo : location.origin + rede.logo} alt="Logo da rede" height="70" /></td>}
        <td className="pdf-cab-txt">{!timbre ? <><b>{(d.perfis?.nome || '').toUpperCase()}</b><br />{(d.turmas.escolas?.nome || '').toUpperCase()}</> : <><b>{l1}</b><br />{l2 && <>{l2}<br /></>}{(d.turmas.escolas?.nome || '').toUpperCase()}</>}</td>
      </tr></tbody></table>
      <h1>PLANO DE ENSINO - {d.ano_letivo}</h1>
      <table>
        <tbody>
          <tr><th colSpan={4} className="faixa">IDENTIFICAÇÃO DO PLANO</th></tr>
          <tr><td colSpan={4}><b>Escola:</b> {d.turmas.escolas?.nome}</td></tr>
          <tr><td colSpan={4}><b>Etapa/modalidade de ensino:</b> {etapaDaTurma(d.turmas)}{ano >= 10 && ` · ${d.turmas.serie.replace(/ \(.*/, '')}`}</td></tr>
          <tr><td colSpan={2}><b>{d.turmas_nomes?.includes(',') ? 'Turmas' : 'Turma'}:</b> {d.turmas_nomes || d.turmas.nome}</td>
            <td colSpan={2}><b>Turno:</b> {C(turno === 'Matutino')} Manhã {C(turno === 'Vespertino')} Tarde {C(turno === 'Noturno')} Noite {ano >= 10 && <>{C(turno === 'Intermediário')} Intermediário </>}{C(turno === 'Integral')} Integral</td></tr>
          <tr><td colSpan={4}><b>Trimestre:</b> {C(d.trimestre === 1)} 1º {C(d.trimestre === 2)} 2º {C(d.trimestre === 3)} 3º{ehEja(ano) && <> &nbsp; <b>Semestre:</b> {C(d.turmas.semestre === 1)} 1º {C(d.turmas.semestre === 2)} 2º</>}</td></tr>
          <tr><td colSpan={2}><b>Área de conhecimento:</b> {areaDo(d.componentes.codigo, ano)}</td><td colSpan={2}><b>{ano >= 10 ? 'Componente/Unidade curricular' : 'Componente curricular'}:</b> {d.componentes.nome}</td></tr>
          <tr><td colSpan={4}><b>Professor(a):</b> {d.perfis?.nome}</td></tr>
          <tr><td colSpan={4}><b>Carga horária trimestral:</b> {d.carga_horaria}</td></tr>
          <tr><th colSpan={4} className="faixa">SISTEMATIZAÇÃO DAS APRENDIZAGENS</th></tr>
          <tr className="sub"><th>Unidade temática / Campo de atuação</th><th>Objeto de conhecimento</th><th>Habilidades</th><th>Estratégias de ensino / Metodologias / Materiais de apoio</th></tr>
          {habs.map((h) => (
            <tr key={h.c}><td>{h.u}</td><td>{h.o?.replace(/^•\s*/, '')}</td><td><b>({h.c})</b> {h.t}</td><td>{linhas(d.estrategias?.[h.c])}</td></tr>
          ))}
          {(d.prioritarias || []).length > 0 && <>
            <tr><th colSpan={4} className="faixa">HABILIDADES PRIORITÁRIAS</th></tr>
            {habs.filter((h) => d.prioritarias.includes(h.c)).map((h) => <tr key={'p' + h.c}><td colSpan={4}><b>({h.c})</b> {h.t}</td></tr>)}
          </>}
          <tr><th colSpan={4} className="faixa">INTERDISCIPLINARIDADE</th></tr>
          <tr><td colSpan={4}><b>Temas integradores a serem desenvolvidos no trimestre</b>{linhas(d.temas_integradores)}</td></tr>
          <tr><td colSpan={4}><b>Habilidades (objetos de conhecimento) correlacionadas com habilidades de outros componentes</b>{linhas(d.interdisciplinaridade)}</td></tr>
          {(d.erer || []).some((x) => x.tema?.trim()) && <>
            <tr><th colSpan={4} className="faixa">{NOME_ERER.toUpperCase()}</th></tr>
            {d.erer.filter((x) => x.tema?.trim()).map((x) => (
              <tr key={x.id}><td colSpan={4}><b>{x.tema}</b>{x.habilidades?.length > 0 && ` (${x.habilidades.join(', ')})`}{x.atividade && linhas(x.atividade)}
                {x.material && <div><b>Material:</b> {x.material}</div>}{x.avaliacao && <div><b>Avaliação:</b> {x.avaliacao}</div>}</td></tr>
            ))}
            <tr><td colSpan={4}><small>Base legal: {BASE_LEGAL}</small></td></tr>
          </>}
          <tr><th colSpan={4} className="faixa">NIVELAMENTO</th></tr>
          <tr><td colSpan={4}>{linhas(d.nivelamento)}</td></tr>
          <tr><th colSpan={4} className="faixa">COMPETÊNCIAS DIGITAIS &amp; METODOLOGIAS INOVADORAS</th></tr>
          <tr className="sub"><th colSpan={2}>Recursos tecnológicos utilizados</th><th colSpan={2}>Metodologias ativas aplicadas</th></tr>
          <tr><td colSpan={2}><Caixas itens={RECURSOS_TEC} valor={d.recursos_tecnologicos || []} outro="Outro" /></td>
            <td colSpan={2}><Caixas itens={METODOLOGIAS} valor={d.metodologias_ativas || []} outro="Outra" /></td></tr>
          <tr><th colSpan={4} className="faixa">PROJETO INTERDISCIPLINAR</th></tr>
          <tr><td colSpan={4}><b>Nome do projeto:</b> {d.projeto?.nome}</td></tr>
          <tr><td colSpan={4}><b>Descrição:</b>{linhas(d.projeto?.descricao)}</td></tr>
          <tr><td colSpan={4}><b>Objetivos:</b>{linhas(d.projeto?.objetivos)}</td></tr>
          <tr><td colSpan={4}><b>Metodologia:</b>{linhas(d.projeto?.metodologia)}</td></tr>
          <tr><th colSpan={4} className="faixa">PROPOSTAS DE AVALIAÇÃO</th></tr>
          <tr><td colSpan={4} className="aval-doc">
            <table className="aval-tab" cellSpacing="6">
              <thead><tr><th>#</th><th>Tipo de avaliação</th><th>Nome da avaliação</th><th>Pontos</th><th>Data prevista</th></tr></thead>
              <tbody>{Array.from({ length: MAX_AVALIACOES }, (_, i) => d.avaliacoes?.[i] || {}).map((a, i) => (
                <tr key={i}><td className="n">{i + 1}</td><td className="cx">{a.tipo || '—'}</td><td className="cx">{a.nome || ' '}</td>
                  <td className="cx pts">{a.pontos ?? ' '}</td><td className="cx">{a.data ? a.data.split('-').reverse().join('/') : 'dd/mm/aaaa'}</td></tr>
              ))}</tbody>
            </table>
          </td></tr>
          <tr><td colSpan={4}><b>Total:</b> {soma} de {total} pontos · média: {(total * 0.6).toLocaleString('pt-BR', { minimumFractionDigits: 1 })} pontos (60%){d.avaliacao && <div>{linhas(d.avaliacao)}</div>}</td></tr>
          <tr><th colSpan={4} className="faixa">REFERÊNCIAS</th></tr>
          <tr className="sub"><th colSpan={2}>Professor(a)</th><th colSpan={2}>Estudante</th></tr>
          <tr><td colSpan={2}>{linhas(d.referencias_professor)}</td><td colSpan={2}>{linhas(d.referencias_estudante)}</td></tr>
        </tbody>
      </table>
      {!propria && <p className="pdf-aprov">{d.status === 'aprovado' && d.aprovado_em ? `Aprovado pelo(a) pedagogo(a) ${d.aprovador?.nome || ''} em ${quando(d.aprovado_em)}.` : 'Plano ainda não aprovado pelo pedagogo.'}</p>}
      <p className="pdf-rodape">Habilidades: Orientações Curriculares 2026 (SEDU-ES) e BNCC (MEC, 2018). Gerado pela DUCAI em {new Date().toLocaleDateString('pt-BR')}.</p>
      <div className="pdf-marca"><img src={location.origin + '/logo-assinatura.jpg'} alt="DUCAI: Uma rede de inteligência humanizada para a educação." height="80" /><br /><span style={{ fontWeight: 'normal' }}><b>Nossa missão:</b> {MISSAO}</span><br />www.ducai.com.br{propria && <><br /><span style={{ fontWeight: 'normal' }}>{NOTA_AUTONOMO}</span></>}</div>
    </div>
  )
}
