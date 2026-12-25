import { createContext, useContext, useEffect, useState } from 'react'
import { PONTOS_TRIMESTRE, definirRegras } from './modelo'
import { supabase } from './supabase'
import { definirAno, definirRedeEstadual } from './ano'
import { modoDe } from './modo'
import { aoSair } from './salaOffline'

const Ctx = createContext(null)

export function SessaoProvider({ children }) {
  const [sessao, setSessao] = useState(undefined)
  const [perfil, setPerfil] = useState(null)
  // Link de convite (type=invite) também leva à criação de senha
  const [recuperacao, setRecuperacao] = useState(() => /type=(invite|recovery)/.test(window.location.hash))

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSessao(data.session))
    const { data } = supabase.auth.onAuthStateChange((e, s) => { if (e === 'PASSWORD_RECOVERY') setRecuperacao(true); if (e === 'SIGNED_OUT') { sessionStorage.removeItem('ducai-escola'); aoSair() } setSessao(s) })
    return () => data.subscription.unsubscribe()
  }, [])

  const carregarPerfil = () => sessao && supabase.from('perfis').select('*, escolas!escola_id(nome, municipio, uf, rede_id, modo, redes(nome,municipio,logo,tipo)), ativa:escolas!escola_ativa_id(id, nome, municipio, uf, rede_id, demo, redes(nome,municipio,tipo))').eq('id', sessao.user.id).single()
      .then(async ({ data, error }) => {
        if (error) return setPerfil({ erro: error.message })
        // Acessos além do papel: Secretaria de Educação da rede e lotações (habilitação na escola)
        const a = (await supabase.rpc('meus_acessos')).data || { semed: [], escolas: [] }
        data.semed = a.semed || []
        // Equipe da rede dentro de uma escola: as telas passam a trabalhar nela, com as funções do nível da pessoa
        if (data.semed.length && data.escolas?.modo === 'avulsa' && data.modo_trabalho !== 'autonomo') Object.assign(data, { escola_id: null, escolas: null })
        data.vinculo = { escola_id: data.escola_id, escolas: data.escolas }
        if (a.foco) {
          const { data: e } = await supabase.from('escolas').select('id, nome, municipio, uf, rede_id, modo, demo, redes(nome,municipio,logo,tipo)').eq('id', a.foco).maybeSingle()
          if (e) { Object.assign(data, { nivelRede: a.foco_nivel, escola_id: e.id, escolas: e, ativa: e, turnos: [] }); a.escolas = (a.escolas || []).filter((x) => x.escola_id === e.id) }
        }
        data.secretariaEscolas = (a.escolas || []).filter((x) => x.nivel === 'secretaria').map((x) => x.escola_id)
        if (data.nivelRede === 'gestao') data.secretariaEscolas = [data.escola_id]
        data.secretaria = data.secretariaEscolas.length > 0
        data.coordenacao = (a.escolas || []).some((x) => x.nivel === 'coordenacao')
        // Quantas escolas/redes a pessoa acessa: com mais de uma, o botão de trocar vínculo continua visível
        data.nAcessos = new Set([...(a.escolas || []).map((x) => x.escola_id), ...(a.semed || []).map((x) => 'rede:' + x.rede_id)]).size
        data.semedGestao = data.semed.some((x) => x.nivel === 'gestao')
        if (data.papel === 'professor' && (data.nivelRede || (data.semed.length && !data.escola_id) || (a.escolas || []).some((x) => ['gestao', 'pedagogico'].includes(x.nivel)))) { data.papel_real = 'professor'; data.papel = 'pedagogo' }
        if (!data.escolas && data.semed.length) data.escolas = { nome: data.semed[0].rede, rede_id: data.semed[0].rede_id, modo: 'institucional' }
        // Ano letivo: ativo da escola (virada feita pela secretaria) ou da rede, ou o ano escolhido no arquivo
        const rede = data.escolas?.rede_id || data.ativa?.rede_id, esc = data.escola_id || data.ativa?.id
        let ativo = 2027
        if (rede && esc) { const r = await supabase.rpc('ano_ativo_escola', { p_escola: esc }); if (r.data) ativo = r.data }
        else if (rede) { const r = await supabase.rpc('ano_ativo', { p_rede: rede }); if (r.data) ativo = r.data }
        else { const r = await supabase.from('turmas').select('ano_letivo').eq('dono_id', data.id).order('ano_letivo', { ascending: false }).limit(1); if (r.data?.[0]) ativo = r.data[0].ano_letivo }
        const ver = Number(localStorage.getItem('ducai-ano')) || ativo
        data.ano_ativo = ativo; data.ano = ver; data.arquivo = ver !== ativo
        definirAno(ver)
        // Distribuição de pontos da rede (definida pela Secretaria de Educação da rede; padrão 30/30/40)
        if (rede) { const r = await supabase.from('redes').select('pontos,tipo,regras').eq('id', rede).maybeSingle(); definirRedeEstadual(r.data?.tipo === 'estadual' && modoDe(data) === 'rede'); definirRegras(modoDe(data) === 'rede' ? r.data?.regras : null); if (r.data?.pontos?.length === 3) Object.assign(PONTOS_TRIMESTRE, { 1: r.data.pontos[0], 2: r.data.pontos[1], 3: r.data.pontos[2] }) }
        if (!rede) { definirRedeEstadual(false); definirRegras() }
        setPerfil(data)
      })
  useEffect(() => { if (!sessao) setPerfil(null); else carregarPerfil() }, [sessao])

  return <Ctx.Provider value={{ sessao, perfil, recarregarPerfil: carregarPerfil, recuperacao, fimRecuperacao: () => setRecuperacao(false) }}>{children}</Ctx.Provider>
}

export const useSessao = () => useContext(Ctx)
