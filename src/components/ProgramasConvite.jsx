import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import UfCidade from './UfCidade'

// Texto da página pública: sem valores futuros (eles ficam no perfil), pedido do usuário em 25/12/2026
const PUBLICO = {
  cocriador: 'Ajude a construir e estruturar a DUCAI desde o começo: teste as ferramentas, dê a sua opinião e sugira melhorias. Premium grátis por 24 meses, selo permanente e prioridade nas novidades. A escola piloto não participa.',
  tester: 'Ajude a construir e estruturar a DUCAI: use no seu dia a dia, aponte o que melhorar e apresente aos colegas. Básico grátis por 30 dias e Passes de Fundador para convidar. Se divulgar e cumprir a meta de ativações no prazo, pode ganhar mais 12 meses de Básico grátis.',
  fundador: 'Esteja entre os primeiros a usar a DUCAI. Básico grátis por 30 dias.',
}

const numero = (n) => Number(n).toLocaleString('pt-BR')

// A divulgação de Fundador só começa quando as vagas de CoCriador acabam
export const cocriadorEsgotado = (programas) => programas.find((p) => p.codigo === 'cocriador')?.restantes === 0

// Explicação dos programas, busca de convite e inscrição de Tester (página /convite e página inicial)
export default function ProgramasConvite({ inicial }) {
  const [programas, setProgramas] = useState([])
  const [busca, setBusca] = useState({ uf: 'ES', cidade: '' })
  const [achados, setAchados] = useState(null)
  const [f, setF] = useState({ nome: '', email: '', aceite: false })
  const [msg, setMsg] = useState('')
  const [local, setLocal] = useState(null) // { lat, lon, precisao, municipio, vagas }
  const [aviso, setAviso] = useState('')
  const SEM_LOCAL = 'Sem a localização não é possível confirmar a cidade. Libere a localização para este site nas configurações do navegador e tente de novo, ou escreva para contato@ducai.com.br.'
  function localizar() {
    setLocal(null)
    if (!navigator.geolocation) return setAviso(SEM_LOCAL)
    setAviso('Localizando...')
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      if (coords.accuracy > 5000) return setAviso('A localização veio imprecisa. Faça a inscrição pelo celular, com a localização ligada.')
      const { data, error } = await supabase.rpc('local_tester', { p_lat: coords.latitude, p_lon: coords.longitude })
      if (error) return setAviso('Não foi possível confirmar a cidade agora. Tente de novo.')
      if (!data) return setAviso('Nesta fase, as inscrições são só para quem está no Espírito Santo.')
      setAviso(''); setLocal({ ...data, lat: coords.latitude, lon: coords.longitude, precisao: coords.accuracy })
    }, () => setAviso(SEM_LOCAL), { enableHighAccuracy: true, timeout: 15000 })
  }
  useEffect(() => { supabase.rpc('vagas_programas').then(({ data }) => setProgramas(data || [])) }, [])
  const tester = programas.find((p) => p.codigo === 'tester')
  // Na página inicial (divulgação), Fundador entra só depois de CoCriador; /convite mostra os três
  const mostrar = inicial && !cocriadorEsgotado(programas) ? programas.filter((p) => p.codigo !== 'fundador') : programas
  async function buscar(e) {
    e.preventDefault()
    const { data, error } = await supabase.rpc('buscar_convites', { p_uf: busca.uf, p_municipio: busca.cidade })
    setAchados(error ? [] : data || [])
  }
  async function inscrever(e) {
    e.preventDefault(); setMsg('')
    const { data, error } = await supabase.rpc('inscrever_tester', { p_nome: f.nome, p_email: f.email, p_lat: local.lat, p_lon: local.lon, p_precisao: local.precisao, p_aceite: f.aceite })
    setMsg(error ? error.message : data === 'espera' ? 'Inscrição recebida na lista de espera. Se abrir vaga na sua cidade, você receberá o convite por e-mail.' : 'Inscrição recebida. Se houver vaga, você receberá o convite por e-mail.')
    if (!error) setF({ ...f, nome: '', email: '', aceite: false })
  }
  return (
    <section id="programas" className="lp2-secao">
      <h2>Programas por convite</h2>
      <p className="fc-intro lp2-sub">Para professores(as) com Conta Pessoal. A entrada é feita com um Passe.</p>
      <p className="fc-intro lp2-sub">A sua participação é importante: CoCriadores e Testers ajudam a construir e estruturar a DUCAI. Ela estará em todo o Espírito Santo, por isso as vagas de Tester são divididas por município e região.</p>
      <div className={'lp2-perfis lp2-precos' + (mostrar.length === 2 ? ' dois' : '')}>
        {mostrar.map((p) => <div key={p.codigo} className="lp2-perfil">
          <h3>{p.nome}</h3>
          <p className="preco"><b>{numero(p.restantes)}</b> de {numero(p.vagas)} vagas</p>
          <p><b>{p.aberto ? 'Aberto' : 'Em breve'}</b></p>
          <p>{PUBLICO[p.codigo]}</p>
        </div>)}
      </div>
      <div className="convite-caixas">
        <form className="cartao" onSubmit={buscar}>
          <h3>Procurar convite na minha cidade</h3>
          <p className="dica">Aparecem os Testers que pediram para ser encontrados e ainda têm Passe.</p>
          <UfCidade uf={busca.uf} cidade={busca.cidade} onChange={(uf, cidade) => { setBusca({ uf, cidade }); setAchados(null) }} />
          <button disabled={!busca.cidade}>Procurar</button>
          {achados && (achados.length ? <ul>{achados.map((a, i) => <li key={i}><b>{a.nome}</b>: {a.contato}</li>)}</ul> : <p role="status">Ainda não há convites disponíveis nesta cidade.</p>)}
        </form>
        {tester?.inscricoes && <form className="cartao" onSubmit={inscrever}>
          <h3>Quero ser Tester</h3>
          <label className="campo">Nome completo<input value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} required minLength={3} maxLength={120} /></label>
          <label className="campo">E-mail<input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required maxLength={160} /></label>
          <p className="dica">A sua cidade é confirmada pela localização do celular. Guardamos só o nome do município.</p>
          <button type="button" className="secundario" onClick={localizar}>{local ? 'Atualizar localização' : 'Usar minha localização'}</button>
          {local && <p role="status">Cidade: <b>{local.municipio}</b> · Vagas de Tester: <b>{local.vagas}</b></p>}
          {aviso && <p className="dica" role="status">{aviso}</p>}
          <label className="convite-aceite"><input type="checkbox" checked={f.aceite} onChange={(e) => setF({ ...f, aceite: e.target.checked })} required />
            <span>Concordo que a DUCAI use a minha localização para confirmar o município e guarde estes dados para tratar do convite, conforme a <Link to="/privacidade">Política de Privacidade</Link>.</span></label>
          <button disabled={!local || !f.aceite}>Enviar inscrição</button>
          {msg && <p className="aviso" role="status">{msg}</p>}
        </form>}
      </div>
    </section>
  )
}
