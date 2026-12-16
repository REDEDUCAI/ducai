import { useEffect, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { TIPOS, LETRAS, CartaoResposta } from '../lib/provas'

// Impressão: uma prova por aluno (ordem própria, nome, QR e cartão-resposta), só cartões ou gabarito
export default function ProvaImpressao() {
  const { id } = useParams()
  const [sp] = useSearchParams()
  const gabarito = sp.get('gabarito'); const soCartoes = sp.get('cartoes')
  const [d, setD] = useState(null)
  useEffect(() => {
    (async () => {
      const { data: p, error } = await supabase.from('provas').select('*, turmas(nome,turno,escolas(nome,redes(municipio,logo))), componentes(nome)').eq('id', id).single()
      if (error) return setD({ erro: error.message })
      const [pa, al, qs] = await Promise.all([
        supabase.from('provas_alunos').select('*').eq('prova_id', id),
        supabase.from('alunos').select('id,nome,numero').eq('turma_id', p.turma_id),
        supabase.from('questoes').select('*').in('id', p.questoes),
      ])
      const am = Object.fromEntries((al.data || []).map((a) => [a.id, a])); const qm = Object.fromEntries((qs.data || []).map((q) => [q.id, q]))
      const lin = (pa.data || []).map((x) => ({ ...x, aluno: am[x.aluno_id] })).filter((x) => x.aluno).sort((a, b) => (a.aluno.numero ?? 999) - (b.aluno.numero ?? 999) || a.aluno.nome.localeCompare(b.aluno.nome))
      setD({ p, lin, q: p.questoes.map((x) => qm[x]) })
    })()
  }, [id])
  if (!d) return <p>Preparando a impressão...</p>
  if (d.erro) return <p>Não foi possível abrir a prova: {d.erro}</p>
  const { p, lin, q } = d
  const rede = p.turmas?.escolas?.redes
  const data = p.data ? new Date(p.data + 'T12:00').toLocaleDateString('pt-BR') : '____/____/______'
  const qDo = (x, i) => q[x.ordem[i] - 1]

  const Cab = ({ x }) => (
    <div className="pv-cab">
      {rede?.logo && <img src={rede.logo.startsWith('data:') ? rede.logo : location.origin + rede.logo} alt="" height="46" />}
      <div><b>PREFEITURA MUNICIPAL DE {(rede?.municipio || '').toUpperCase()} · SECRETARIA MUNICIPAL DE EDUCAÇÃO</b><br />{(p.turmas?.escolas?.nome || '').toUpperCase()}<br />
        <b>{p.titulo}</b> · {TIPOS[p.tipo]} · {p.componentes?.nome}{p.trimestre ? ` · ${p.trimestre}º trimestre` : ''} · Data: {data}<br />
        Aluno(a): <b>{x.aluno.nome}</b> · Nº {x.aluno.numero ?? '__'} · Turma {p.turmas?.nome}</div>
    </div>)

  return (
    <div className="pv">
      <div className="nao-imprimir barra-pdf"><button onClick={() => window.print()}>Imprimir / salvar em PDF</button><span className="dica">{lin.length} aluno(s). Imprima em tamanho real (100%), sem "ajustar à página", para a câmera ler o cartão.</span></div>
      {gabarito ? (
        <div className="pv-pag">
          <h3>Gabarito por aluno · {p.titulo} · Turma {p.turmas?.nome}</h3>
          <p>Cada aluno tem as questões em ordem própria. Gabarito da prova montada: {q.map((qq, i) => `${i + 1}${LETRAS[qq?.correta]}`).join(' · ')}</p>
          <table className="pv-gab"><thead><tr><th>Nº</th><th>Aluno</th><th>Código</th><th>Respostas certas na ordem da prova do aluno</th></tr></thead>
            <tbody>{lin.map((x) => <tr key={x.id}><td>{x.aluno.numero}</td><td>{x.aluno.nome}</td><td>{x.codigo}</td><td>{x.ordem.map((_, i) => `${i + 1}${LETRAS[qDo(x, i)?.correta]}`).join(' ')}</td></tr>)}</tbody></table>
        </div>
      ) : lin.map((x) => (
        <div key={x.id} className="pv-pag">
          <Cab x={x} />
          <CartaoResposta codigo={x.codigo} nalts={x.ordem.map((_, i) => qDo(x, i)?.alternativas.length || 4)} />
          {!soCartoes && <ol className="pv-qs">{x.ordem.map((_, i) => { const qq = qDo(x, i); if (!qq) return null; return (
            <li key={i}>
              {qq.adaptada && <span className="pv-adapt">ADAPTADA</span>}
              {qq.imagem && <img src={qq.imagem} alt="" referrerPolicy="no-referrer" />}
              {(!qq.imagem || !/^(Encceja|OBMEP)/.test(qq.fonte || '')) && <p>{qq.enunciado}</p>}
              <ol type="A">{qq.alternativas.map((a, j) => <li key={j}>{a}</li>)}</ol>
              {qq.fonte && <small className="pv-fonte">Fonte: {qq.fonte}</small>}
            </li>) })}</ol>}
          <div className="pv-rodape">DUCAI · www.ducai.com.br · código {x.codigo}</div>
        </div>
      ))}
    </div>
  )
}
