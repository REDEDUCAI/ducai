import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { MarcaDucai } from '../lib/marca'
import { TimbradoTopo, TimbradoRodape } from '../components/Timbrado'
import { fmtData } from '../lib/diario'

// Requerimento que a família preenche e assina para propor o avanço: /requerimento-avanco?turma=&aluno=
// A regra citada vem do regimento da própria rede (Configuração da rede); nada de uma rede aparece em outra.
export default function RequerimentoAvanco() {
  const q = new URLSearchParams(location.search)
  const [d, setD] = useState(null)
  useEffect(() => {
    Promise.all([
      supabase.from('turmas').select('nome,serie,turno,ano_letivo,escolas(nome,logo,endereco,telefone,email_contato,redes(nome,tipo,uf,municipio,logo,movimento))').eq('id', q.get('turma')).maybeSingle(),
      q.get('aluno') ? supabase.from('alunos').select('nome,nascimento,estudantes(matricula)').eq('id', q.get('aluno')).maybeSingle() : { data: null },
    ]).then(([t, a]) => setD({ t: t.data, a: a.data }))
  }, [])
  if (!d) return <p className="centro">Preparando o requerimento...</p>
  if (!d.t) return <p className="centro">Turma não encontrada ou sem permissão.</p>
  const { t, a } = d, esc = t.escolas, rede = esc?.redes, regra = rede?.movimento?.avancado?.regra
  const linha = (rotulo, valor) => <p className="req-campo"><span>{rotulo}</span><b>{valor || ''}</b></p>
  return (
    <div className="relatorio retrato">
      <style>{`@page { size: A4 portrait; margin: 15mm; }
.req p { margin: .3rem 0; line-height: 1.35; } .req h2 { text-align: center; font-size: 12pt; margin: .5rem 0; } .req h3 { font-size: 10.5pt; margin: .5rem 0 .1rem; }
.req-campo { display: flex; gap: .5rem; align-items: flex-end; } .req-campo span { white-space: nowrap; } .req-campo b { flex: 1; border-bottom: 1px solid #000; min-height: 1.3em; }
.req-pautas div { border-bottom: 1px solid #000; height: 1.6rem; }
.req-assina { margin: 1.8rem auto 0; width: 70%; border-top: 1px solid #000; text-align: center; padding-top: .2rem; }`}</style>
      <div className="barra-pdf so-tela"><button onClick={() => window.print()}>Imprimir / salvar em PDF</button></div>
      <div className="pdf folha req">
        <TimbradoTopo rede={rede} escola={esc} />
        <h2>REQUERIMENTO DE AVANÇO DE ESTUDO</h2>
        <p>À Direção e à Equipe Pedagógica da escola.</p>
        <h3>Estudante</h3>
        {linha('Nome:', a?.nome)}
        {linha('Data de nascimento:', fmtData(a?.nascimento))}
        {linha('Matrícula:', a?.estudantes?.matricula)}
        {linha('Ano e turma atuais:', `${t.serie || ''} · turma ${t.nome} · ${t.turno || ''} · ${t.ano_letivo}`)}
        <h3>Pai, mãe ou responsável</h3>
        {linha('Nome:')}
        {linha('Parentesco:')}
        {linha('Telefone para contato:')}
        <p>Solicito que a escola avalie o avanço do(a) estudante acima para o ano seguinte, pelos motivos abaixo.</p>
        <h3>Justificativa da proposta</h3>
        <div className="req-pautas">{[1, 2, 3, 4, 5].map((n) => <div key={n} />)}</div>
        {regra && <p><b>Regra do regimento da rede:</b> {regra}</p>}
        <p>Estou ciente de que este requerimento não garante o avanço, que depende da avaliação da escola.</p>
        <p>Local e data: ______________________, ____/____/________.</p>
        <div className="req-assina">Assinatura do pai, mãe ou responsável</div>
        <h3>Uso da escola</h3>
        <p>Recebido em ____/____/________.</p>
        <div className="req-assina">Assinatura e função de quem recebeu</div>
        <TimbradoRodape escola={esc} />
      </div>
      <MarcaDucai />
    </div>
  )
}
