// Convite por e-mail ao profissional cadastrado em uma escola (ficha de professor).
// Novo na DUCAI: recebe o convite (modelo "invite") para criar a senha.
// Já tem conta: recebe o aviso de acesso (modelo "magic_link") e continua com a mesma senha.
// Só quem enxerga a ficha pela segurança do banco (gestão da escola) consegue disparar.
import { createClient } from 'npm:@supabase/supabase-js@2'

const URL = Deno.env.get('SUPABASE_URL')!
const ANON = Deno.env.get('SUPABASE_ANON_KEY')!
const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const SITE = 'https://ducai.com.br'
const cors = { 'Access-Control-Allow-Origin': SITE, 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' }
const resp = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } })
const FUNCAO: Record<string, string> = { professor: 'Professor(a)', pedagogo: 'Pedagogo(a)' }

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const { ficha_id, email, nome } = await req.json()
    const quem = createClient(URL, ANON, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } })
    const { data: eu } = await quem.auth.getUser()
    if (!eu?.user) return resp({ erro: 'Sessão inválida.' }, 401)
    // Convite direto da retaguarda: só o administrador (eh_admin considera a segunda etapa do login)
    if (email) {
      const { data: admin } = await quem.rpc('eh_admin')
      if (admin !== true) return resp({ erro: 'Somente a administração.' }, 403)
      const r = await createClient(URL, SERVICE).auth.admin.inviteUserByEmail(String(email), { data: { nome: String(nome ?? '').slice(0, 120) }, redirectTo: SITE + '/nova-senha' })
      if (r.error) return resp({ erro: /already|registered|exists/i.test(r.error.message) ? 'Este e-mail já tem conta na DUCAI.' : r.error.message }, 400)
      return resp({ ok: true, tipo: 'convite' })
    }
    // A ficha só é lida se a pessoa tem permissão (RLS)
    const { data: f } = await quem.from('fichas_professores').select('nome, email, escola_id, escolas(nome, redes(nome))').eq('id', ficha_id).maybeSingle()
    if (!f?.email) return resp({ erro: 'Ficha não encontrada ou sem permissão.' }, 403)
    const dados = { nome: f.nome, escola: f.escolas?.nome ?? '', rede: f.escolas?.redes?.nome ?? '', funcao: FUNCAO.professor }
    const adm = createClient(URL, SERVICE)
    const conv = await adm.auth.admin.inviteUserByEmail(f.email, { data: dados, redirectTo: SITE + '/nova-senha' })
    if (!conv.error) return resp({ ok: true, tipo: 'convite' })
    if (!/already|registered|exists/i.test(conv.error.message)) return resp({ erro: conv.error.message }, 400)
    // Já tem conta: guarda a escola do aviso nos dados do usuário e envia o link de acesso
    const { data: lista } = await adm.from('perfis').select('id').ilike('email', f.email).maybeSingle()
    if (lista?.id) {
      const { data: u } = await adm.auth.admin.getUserById(lista.id)
      await adm.auth.admin.updateUserById(lista.id, { user_metadata: { ...(u?.user?.user_metadata ?? {}), ...dados, aviso: 'vinculo' } })
    }
    const pub = createClient(URL, ANON)
    const r = await pub.auth.signInWithOtp({ email: f.email, options: { shouldCreateUser: false, emailRedirectTo: SITE + '/areadetrabalho' } })
    return r.error ? resp({ erro: r.error.message }, 400) : resp({ ok: true, tipo: 'aviso' })
  } catch (e) {
    return resp({ erro: String(e) }, 500)
  }
})
