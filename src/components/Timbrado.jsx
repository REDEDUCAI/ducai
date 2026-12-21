// Timbrado dos documentos impressos (pedido do usuário, 21/12/2026):
// logo da rede (automática) à esquerda; Prefeitura, Secretaria de Educação e escola no centro; logo da escola à direita.
// Rodapé: endereço e contato da escola.
const src = (l) => (!l ? null : l.startsWith('data:') || l.startsWith('http') ? l : location.origin + l)

export function TimbradoTopo({ rede, escola }) {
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
