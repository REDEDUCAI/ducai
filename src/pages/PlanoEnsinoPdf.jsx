import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { carregarBncc } from '../lib/bncc'
import { RECURSOS_TEC, METODOLOGIAS, AREA, PONTOS_TRIMESTRE } from '../lib/modelo'

const X = (sim) => (sim ? '( X )' : '(   )')
const linhas = (t) => (t || '').split('\n').map((l, i) => <div key={i}>{l || ' '}</div>)

function Caixas({ itens, valor, outro }) {
  const extra = valor.find((v) => v.startsWith(outro + ': '))
  return (
    <>
      {itens.map((i) => <div key={i}>{X(valor.includes(i))} {i}</div>)}
      <div>{X(!!extra)} {outro}. Especifique: {extra ? extra.slice(outro.length + 2) : '______________________'}</div>
    </>
  )
}

export default function PlanoEnsinoPdf() {
  const { id } = useParams()
  const [d, setD] = useState(null)
  const [bncc, setBncc] = useState([])

  useEffect(() => {
    supabase.from('planos_trimestrais')
      .select('*, turmas(nome,serie,turno,escolas(nome)), componentes(codigo,nome), perfis!professor_id(nome), aprovador:perfis!aprovado_por(nome)')
      .eq('id', id).single()
      .then(async ({ data, error }) => {
        if (error) return setD({ erro: error.message })
        setBncc(await carregarBncc(data.componentes.codigo))
        setD(data)
      })
  }, [id])


  if (!d) return <p>Preparando o plano...</p>
  if (d.erro) return <p>Não foi possível abrir o plano: {d.erro}</p>
  const ano = parseInt(d.turmas.serie || d.turmas.nome, 10)
  const habs = bncc.filter((h) => d.habilidades.includes(h.c) && (!ano || h.a.includes(ano)))
  const turno = d.turmas.turno || ''

  return (
    <div className="pdf">
      <div className="nao-imprimir barra-pdf"><button onClick={() => window.print()}>Salvar em PDF / imprimir</button> <span className="dica">Na janela de impressão, escolha "Salvar como PDF" e orientação paisagem.</span></div>
      <div className="pdf-cab">
        <img src="/logo-horizontal.jpg" alt="DUCAI" />
        <div><b>PREFEITURA MUNICIPAL DE GUARAPARI</b><br />SECRETARIA MUNICIPAL DE EDUCAÇÃO</div>
      </div>
      <h1>PLANO DE ENSINO - {d.ano_letivo}</h1>
      <table>
        <tbody>
          <tr><th colSpan={4} className="faixa">IDENTIFICAÇÃO DO PLANO</th></tr>
          <tr><td colSpan={4}><b>Escola:</b> {d.turmas.escolas?.nome}</td></tr>
          <tr><td colSpan={4}><b>Etapa/modalidade de ensino:</b> Ensino Fundamental - Anos Finais</td></tr>
          <tr><td colSpan={2}><b>Turma:</b> {d.turmas.nome}</td>
            <td colSpan={2}><b>Turno:</b> {X(turno === 'Matutino')} Manhã {X(turno === 'Vespertino')} Tarde {X(turno === 'Noturno')} Noite {X(turno === 'Integral')} Integral</td></tr>
          <tr><td colSpan={4}><b>Trimestre:</b> {X(d.trimestre === 1)} 1º {X(d.trimestre === 2)} 2º {X(d.trimestre === 3)} 3º</td></tr>
          <tr><td colSpan={2}><b>Área de conhecimento:</b> {AREA[d.componentes.codigo]}</td><td colSpan={2}><b>Componente curricular:</b> {d.componentes.nome}</td></tr>
          <tr><td colSpan={4}><b>Professor(a):</b> {d.perfis?.nome}</td></tr>
          <tr><td colSpan={4}><b>Carga horária trimestral:</b> {d.carga_horaria}</td></tr>
          <tr><th colSpan={4} className="faixa">SISTEMATIZAÇÃO DAS APRENDIZAGENS</th></tr>
          <tr className="sub"><th>Unidade temática / Campo de atuação</th><th>Objeto de conhecimento</th><th>Habilidades</th><th>Estratégias de ensino / Metodologias / Materiais de apoio</th></tr>
          {habs.map((h) => (
            <tr key={h.c}><td>{h.u}</td><td>{h.o?.replace(/^•\s*/, '')}</td><td><b>({h.c})</b> {h.t}</td><td>{linhas(d.estrategias?.[h.c])}</td></tr>
          ))}
          <tr><th colSpan={4} className="faixa">INTERDISCIPLINARIDADE</th></tr>
          <tr><td colSpan={4}><b>Temas integradores a serem desenvolvidos no trimestre</b>{linhas(d.temas_integradores)}</td></tr>
          <tr><td colSpan={4}><b>Habilidades (objetos de conhecimento) correlacionadas com habilidades de outros componentes</b>{linhas(d.interdisciplinaridade)}</td></tr>
          <tr><th colSpan={4} className="faixa">NIVELAMENTO</th></tr>
          <tr><td colSpan={4}>{linhas(d.nivelamento)}</td></tr>
          <tr><th colSpan={4} className="faixa">COMPETÊNCIAS DIGITAIS &amp; METODOLOGIAS INOVADORAS</th></tr>
          <tr className="sub"><th colSpan={2}>Recursos tecnológicos utilizados</th><th colSpan={2}>Metodologias ativas aplicadas</th></tr>
          <tr><td colSpan={2}><Caixas itens={RECURSOS_TEC} valor={d.recursos_tecnologicos || []} outro="Outro" /></td>
            <td colSpan={2}><Caixas itens={METODOLOGIAS} valor={d.metodologias_ativas || []} outro="Outra" /></td></tr>
          <tr><th colSpan={4} className="faixa">PROPOSTAS DE AVALIAÇÃO</th></tr>
          <tr className="sub"><th>Tipo de avaliação</th><th>Nome da avaliação</th><th>Pontos</th><th>Data prevista</th></tr>
          {(d.avaliacoes || []).map((a, i) => <tr key={i}><td>{a.tipo}</td><td>{a.nome}</td><td>{a.pontos}</td><td>{a.data ? a.data.split('-').reverse().join('/') : ''}</td></tr>)}
          <tr><td colSpan={4}><b>Total:</b> {(d.avaliacoes || []).reduce((s, a) => s + (Number(a.pontos) || 0), 0)} de {PONTOS_TRIMESTRE[d.trimestre]} pontos · média: {(PONTOS_TRIMESTRE[d.trimestre] * 0.6).toLocaleString('pt-BR', { minimumFractionDigits: 1 })} pontos (60%){d.avaliacao && <div>{linhas(d.avaliacao)}</div>}</td></tr>
          <tr><th colSpan={4} className="faixa">REFERÊNCIAS</th></tr>
          <tr className="sub"><th colSpan={2}>Professor(a)</th><th colSpan={2}>Estudante</th></tr>
          <tr><td colSpan={2}>{linhas(d.referencias_professor)}</td><td colSpan={2}>{linhas(d.referencias_estudante)}</td></tr>
        </tbody>
      </table>
      <p className="pdf-aprov">{d.status === 'aprovado' ? `Aprovado pelo(a) pedagogo(a) ${d.aprovador?.nome || ''} em ${new Date(d.aprovado_em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).replace(',', ' às')}.` : 'Plano ainda não aprovado pelo pedagogo.'}</p>
      <p className="pdf-rodape">Habilidades: Orientações Curriculares 2026 (SEDU-ES) e BNCC (MEC, 2018). Gerado pela DUCAI em {new Date().toLocaleDateString('pt-BR')}.</p>
      
    </div>
  )
}
