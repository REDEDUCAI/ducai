import { useEffect, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { etapaDaTurma } from '../lib/ano'
import { usaTimbre, linhasDaRede, NOTA_AUTONOMO } from '../lib/timbre'
import { ImgQuestao, TIPOS, letrasDe, gabaritoDe, gabaritoAluno, altsDe, valeDe, num, CartaoResposta } from '../lib/provas'

// Impressão: uma prova por aluno (ordem própria, nome, QR e cartão-resposta), só cartões ou gabarito
export default function ProvaImpressao() {
  const { id } = useParams()
  const [sp] = useSearchParams()
  const gabarito = sp.get('gabarito'); const soCartoes = sp.get('cartoes')
  const [d, setD] = useState(null)
  useEffect(() => {
    (async () => {
      const { data: p, error } = await supabase.from('provas').select('*, turmas(nome,serie,turno,dono_id,timbre_rede,escolas(nome,redes(nome,tipo,uf,municipio,logo,logo_cabecalho))), componentes(nome)').eq('id', id).single()
      if (error) return setD({ erro: error.message })
      const [pa, al, qs, vi] = await Promise.all([
        supabase.from('provas_alunos').select('*').eq('prova_id', id),
        supabase.from('alunos').select('id,nome,numero').eq('turma_id', p.turma_id),
        supabase.from('questoes').select('*').in('id', p.questoes),
        supabase.from('vinculos').select('perfis(nome)').eq('turma_id', p.turma_id).eq('componente_id', p.componente_id).limit(1).maybeSingle(),
      ])
      const am = Object.fromEntries((al.data || []).map((a) => [a.id, a])); const qm = Object.fromEntries((qs.data || []).map((q) => [q.id, q]))
      const lin = (pa.data || []).map((x) => ({ ...x, aluno: am[x.aluno_id] })).filter((x) => x.aluno).sort((a, b) => (a.aluno.numero ?? 999) - (b.aluno.numero ?? 999) || a.aluno.nome.localeCompare(b.aluno.nome))
      setD({ p, lin, q: p.questoes.map((x) => qm[x]), prof: vi.data?.perfis?.nome || '' })
    })()
  }, [id])
  if (!d) return <p>Preparando a impressão...</p>
  if (d.erro) return <p>Não foi possível abrir a prova: {d.erro}</p>
  const { p, lin, q, prof } = d
  const rede = p.turmas?.escolas?.redes
  const data = p.data ? new Date(p.data + 'T12:00').toLocaleDateString('pt-BR') : '____/____/______'
  const qDo = (x, i) => q[x.ordem[i] - 1]

  const propria = !!p.turmas?.dono_id
  const logo = usaTimbre(p.turmas) && (rede?.logo_cabecalho || rede?.logo)
  const src = logo ? (logo.startsWith('data:') ? logo : location.origin + logo) : ''
  // Cabeçalho oficial das avaliações (modelo da rede de Guarapari), com o tipo de avaliação marcado
  const Cab = ({ x }) => (
    <div className="pv-cabo">
      <div className="pv-cabo-topo">
        {src ? <img src={src} alt="" className={rede?.logo_cabecalho ? 'larga' : ''} /> : !propria && <b>{linhasDaRede(rede)[0]}</b>}
        <div className="pv-cabo-esc">
          <b>{(p.turmas?.escolas?.nome || '').toUpperCase()}</b><br />{etapaDaTurma(p.turmas).split(' - ')[0].toUpperCase()}
          <div className="pv-cabo-tipo"><b>AVALIAÇÃO:</b> <span className="nome">{(p.titulo || TIPOS[p.tipo] || '').toUpperCase()}</span>{p.tipo === 'paralela' && <span className="selo-par">PARALELA</span>}{p.trimestre && p.tipo !== 'final' && p.tipo !== 'noa' && <span>· {p.trimestre}º TRIMESTRE</span>}</div>
        </div>
      </div>
      <table className="pv-cabo-tab"><tbody>
        <tr><th>PROFESSOR(A)</th><th>DISCIPLINA</th><th>DATA</th><th>PONTUAÇÃO</th><th rowSpan="2" className="nota">NOTA:</th></tr>
        <tr><td>{prof || ' '}</td><td>{p.componentes?.nome}</td><td>{data}</td><td>{p.valor ? `${String(p.valor).replace('.', ',')} pontos` : ''}</td></tr>
        <tr><td colSpan="4">ALUNO(A): <b>{x.aluno.nome}</b> · Nº {x.aluno.numero ?? '__'}</td><td>TURMA: <b>{p.turmas?.nome}</b></td></tr>
      </tbody></table>
    </div>)

  return (
    <div className="pv">
      <div className="nao-imprimir barra-pdf"><button onClick={() => window.print()}>Imprimir / salvar em PDF</button><span className="dica">{lin.length} aluno(s). Imprima em tamanho real (100%), sem "ajustar à página", para a câmera ler o cartão.</span></div>
      {gabarito ? (
        <div className="pv-pag">
          <h3>Gabarito por aluno · {p.titulo} · Turma {p.turmas?.nome}</h3>
          <p>Cada aluno tem as questões e as alternativas em ordem própria. Gabarito da prova montada: {q.map((qq, i) => `${i + 1}${qq?.formato === 'aberta' ? ' (aberta)' : gabaritoDe(qq)}`).join(' · ')}</p>
          <table className="pv-gab"><thead><tr><th>Nº</th><th>Aluno</th><th>Código</th><th>Respostas certas na ordem da prova do aluno</th></tr></thead>
            <tbody>{lin.map((x) => <tr key={x.id}><td>{x.aluno.numero}</td><td>{x.aluno.nome}</td><td>{x.codigo}</td><td>{x.ordem.map((_, i) => `${i + 1}${qDo(x, i)?.formato === 'aberta' ? ' (aberta)' : gabaritoAluno(x, qDo(x, i))}`).join(' ')}</td></tr>)}</tbody></table>
          {q.some((qq) => qq?.formato === 'aberta') && <><h3>Respostas esperadas das questões abertas (numeração da prova montada)</h3>
            {q.map((qq, i) => qq?.formato === 'aberta' && <p key={i}><b>{i + 1}.</b> {qq.enunciado}<br /><i>{qq.resolucao || 'Sem resposta esperada cadastrada.'}</i></p>)}
            <p>No cartão, o(a) professor(a) pinta C (certa, vale 1), P (parcial, vale metade) ou E (errada) antes de passar a câmera.</p></>}
        </div>
      ) : lin.map((x) => (
        <div key={x.id} className="pv-pag">
          <Cab x={x} />
          <CartaoResposta codigo={x.codigo} itens={x.ordem.map((_, i) => letrasDe(qDo(x, i)))} />
          {!soCartoes && <ol className="pv-qs">{x.ordem.map((_, i) => { const qq = qDo(x, i); if (!qq) return null; return (
            <li key={i}>
              {p.pesos && <b className="pv-vale">({num(valeDe(p, qq.id))} {valeDe(p, qq.id) === 1 ? 'ponto' : 'pontos'})</b>}
              {qq.adaptada && <span className="pv-adapt">ADAPTADA</span>}
              {!/^\/itens\/encceja-20/.test(qq.imagem || '') && <p>{qq.enunciado}</p>}
              {qq.imagem && <ImgQuestao src={qq.imagem} />}
              {qq.formato === 'aberta' ? <div className="pv-linhas">{Array.from({ length: qq.linhas || 5 }, (_, j) => <div key={j} />)}</div>
                : qq.formato === 'vf' ? <p className="pv-vf">( &nbsp; ) Verdadeiro &nbsp;&nbsp;&nbsp; ( &nbsp; ) Falso</p>
                  : <ol type="A">{altsDe(x, qq).map((a, j) => <li key={j}>{a}</li>)}</ol>}
              {qq.fonte && <small className="pv-fonte">Fonte: {qq.fonte}</small>}
            </li>) })}</ol>}
          <div className="pv-rodape">DUCAI · www.ducai.com.br · código {x.codigo}{propria && ' · ' + NOTA_AUTONOMO}</div>
        </div>
      ))}
    </div>
  )
}
