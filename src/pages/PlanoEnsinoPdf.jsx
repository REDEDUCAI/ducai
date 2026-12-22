import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { carregarBncc } from '../lib/bncc'
import DocumentoPlano from '../components/DocumentoPlano'
import { baixarWord, baixarPdf, nomeArquivo } from '../lib/exportar'

export default function PlanoEnsinoPdf() {
  const { id } = useParams()
  const [d, setD] = useState(null)
  const [bncc, setBncc] = useState([])

  useEffect(() => {
    supabase.from('planos_trimestrais')
      .select('*, turmas(nome,serie,turno,semestre,dono_id,timbre_rede,escolas(nome,redes(nome,tipo,uf,municipio,logo))), componentes(codigo,nome), perfis!professor_id(nome), aprovador:perfis!aprovado_por(nome)')
      .eq('id', id).single()
      .then(async ({ data, error }) => {
        if (error) return setD({ erro: error.message })
        setBncc(await carregarBncc(data.componentes.codigo))
        const ts = await supabase.from('turmas').select('nome').in('id', data.turmas_ids?.length ? data.turmas_ids : [data.turma_id])
        data.turmas_nomes = (ts.data || []).map((x) => x.nome).sort().join(', ')
        setD(data)
      })
  }, [id])

  if (!d) return <p>Preparando o plano...</p>
  if (d.erro) return <p>Não foi possível abrir o plano: {d.erro}</p>
  return (
    <>
      <div className="nao-imprimir barra-pdf">
        <button onClick={baixarPdf}>Baixar em PDF</button>
        <button onClick={() => baixarWord(nomeArquivo(d))}>Baixar em Word</button>
        <span className="dica">PDF: na janela que abrir, escolha "Salvar como PDF".</span>
      </div>
      <DocumentoPlano d={d} bncc={bncc} />
    </>
  )
}
