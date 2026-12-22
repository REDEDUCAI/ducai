// Timbrado dos documentos impressos (pedido do usuário, 21/12/2026):
// logo da rede (automática) à esquerda; Prefeitura, Secretaria de Educação e escola no centro; logo da escola à direita.
// Rodapé: endereço e contato da escola.
import { usaTimbre, linhasDaRede } from '../lib/timbre'
const src = (l) => (!l ? null : l.startsWith('data:') || l.startsWith('http') ? l : location.origin + l)

// Turma própria (Conta Pessoal): com o timbre da rede só se o professor deixou ligado em Minhas turmas
export function TimbradoTopo({ rede, escola, turma }) {
  if (turma?.dono_id) {
    const com = usaTimbre(turma)
    return (
      <div className="timbrado">
        <div className="tb-logo">{com && src(rede?.logo) && <img src={src(rede.logo)} alt="Logo da rede" />}</div>
        <div className="tb-txt">{com && linhasDaRede(rede).map((l, i) => <div key={i}>{i ? l : <b>{l}</b>}</div>)}<span>{(escola?.nome || '').toUpperCase()}</span></div>
        <div className="tb-logo" />
      </div>
    )
  }
  return (
    <div className="timbrado">
      <div className="tb-logo">{src(rede?.logo) && <img src={src(rede.logo)} alt="Logo da rede" />}</div>
      <div className="tb-txt"><b>PREFEITURA MUNICIPAL DE {(rede?.municipio || '').toUpperCase()}</b><br />SECRETARIA MUNICIPAL DE EDUCAÇÃO<br /><span>{(escola?.nome || '').toUpperCase()}</span></div>
      <div className="tb-logo">{src(escola?.logo) && <img src={src(escola.logo)} alt="Logo da escola" />}</div>
    </div>
  )
}

export function TimbradoRodape({ escola }) {
  const contato = [escola?.telefone && 'Tel.: ' + escola.telefone, escola?.email_contato].filter(Boolean).join(' · ')
  if (!escola?.endereco && !contato) return null
  return <div className="timbrado-rodape">{escola?.endereco}{escola?.endereco && contato ? ' · ' : ''}{contato}</div>
}
