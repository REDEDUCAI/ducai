import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { IC, Icone } from './Inicial'
import { supabase } from '../lib/supabase'
import { usePrecos, reais } from '../lib/precos'
import CompararPlanos from '../components/CompararPlanos'
import { itensPlano } from '../lib/itensPlano'

// Página pública de planos e preços. Os itens vêm da tabela de planos; os daqui só aparecem se ela não carregar.
const PLANOS = [
  { nome: 'Grátis', preco: 'R$ 0', frase: 'Para começar.', itens: ['Até 2 escolas e 5 turmas ativas', '2 provas por turma em cada trimestre', 'Correção das provas pelo celular', 'Plano trimestral e semanal', 'Frequência, conteúdos e notas', '1 atividade salva na DUCAI Sala'] },
  { chave: 'pago', nome: 'Básico', preco: 'R$ 19,70', frase: 'Para o dia a dia.', antes: 'Tudo do Grátis, e mais:', itens: ['Até 5 escolas e 15 turmas ativas', 'Provas sem limite', 'Resultado por habilidade', 'Cópia de plano', 'Boletim e relatórios em PDF', 'Atividades e conquistas', 'Planner no Google Agenda', '10 atividades salvas na DUCAI Sala'] },
  { chave: 'premium', nome: 'Premium', preco: 'R$ 29,70', frase: 'Para acompanhar cada estudante.', antes: 'Tudo do Básico, e mais:', itens: ['Escolas, turmas e atividades sem limite', 'Mapa da aprendizagem e cobertura curricular', 'Evidências, recomposição e coerência', 'Pastas, documentos e compartilhamento', 'Minha Jornada Docente', 'Modelos prontos da DUCAI Sala', 'Fichas completas de ERER'] },
]

// Trimestral com 5% e anual com 10% de desconto sobre o mensal
const PERIODOS = [
  { k: 'mes', nome: 'Mensal', por: 'por mês' },
  { k: 'tri', nome: 'Trimestral (5% de desconto)', por: 'a cada 3 meses' },
  { k: 'ano', nome: 'Anual (10% de desconto)', por: 'por ano' },
]

export default function Precos({ logado }) {
  const precos = usePrecos(logado)
  const de = (chave) => ({ mes: reais(precos[chave + '/mes']), tri: reais(precos[chave + '/tri']), ano: reais(precos[chave + '/ano']) })
  const VALORES = { Básico: de('pago'), Premium: de('premium') }
  const [per, setPer] = useState(PERIODOS[0])
  // Botões de pagamento só com a venda aberta (ou para a administração testar)
  const [aberta, setAberta] = useState(false)
  const [pix, setPix] = useState(null)
  const [msg, setMsg] = useState('')
  const [linhas, setLinhas] = useState(null)
  useEffect(() => { supabase.from('planos_limites').select('recurso,nome,gratis,pago,premium,quantidade').order('nome').then(({ data }) => setLinhas(data?.length ? data : null)) }, [])
  useEffect(() => { supabase.rpc('vendas_abertas').then(({ data }) => setAberta(data === true)) }, [])
  async function chamar(body) {
    const { data, error } = await supabase.functions.invoke('pagamentos', { body })
    if (!error) return data
    const erro = await error.context?.json?.().catch(() => null)
    setMsg(erro?.erro || 'Não foi possível falar com o serviço de pagamento.')
  }
  async function pagar(plano, meio) {
    setMsg(''); setPix(null)
    const d = await chamar({ acao: 'criar', plano, periodo: per.k, meio })
    if (d?.endereco) location.assign(d.endereco)
    else if (d?.codigo) setPix(d)
  }
  // Enquanto o Pix está na tela, confere o pagamento a cada 5 segundos
  useEffect(() => {
    if (!pix) return
    const t = setInterval(async () => {
      const d = await chamar({ acao: 'conferir', pedido: pix.pedido })
      if (d?.pago) { setPix(null); setMsg('Pagamento confirmado. O seu plano está liberado.') }
    }, 5000)
    return () => clearInterval(t)
  }, [pix])
  return (
    <div className="lp2">
      <header className="lp2-topo">
        <Link to="/" title="Página inicial"><img src="/logo-horizontal.jpg" alt="DUCAI" className="lp2-logo" /></Link>
        <div style={{ marginLeft: 'auto' }}><Link to="/entrar" className="lp2-btn contorno">{logado ? 'Voltar à plataforma' : 'Entrar'}</Link></div>
      </header>
      <section className="lp2-secao">
        <h2>Planos da Conta Pessoal</h2>
        <p className="fc-intro lp2-sub">Para o uso individual do(a) professor(a).</p>
        <div className="lp2-periodos" role="group" aria-label="Período de pagamento">
          {PERIODOS.map((x) => <button key={x.k} className={'lp2-btn' + (x.k === per.k ? '' : ' contorno')} aria-pressed={x.k === per.k} onClick={() => setPer(x)}>{x.nome}</button>)}
        </div>
        {msg && <p className="fc-intro" role="status"><b>{msg}</b></p>}
        {pix && <div className="lp2-perfil lp2-pix">
          <h3>Pague com Pix</h3>
          <img src={pix.imagem.startsWith('data:') ? pix.imagem : 'data:image/png;base64,' + pix.imagem} alt="QR Code do Pix" />
          <textarea readOnly rows={3} value={pix.codigo} aria-label="Pix copia e cola" onFocus={(e) => e.target.select()} />
          <button className="lp2-btn" onClick={() => navigator.clipboard.writeText(pix.codigo)}>Copiar código</button>
          <p>O plano é liberado assim que o pagamento for confirmado. O código vale por 1 hora.</p>
        </div>}
        <div className="lp2-perfis lp2-precos">
          {PLANOS.map((p) => <div key={p.nome} className="lp2-perfil">
            <h3>{p.nome}</h3>
            <p className="preco"><b>{VALORES[p.nome]?.[per.k] || p.preco}</b>{VALORES[p.nome] && ' ' + per.por}</p>
            <p>{p.frase}</p>
            {p.antes && <p><b>{p.antes}</b></p>}
            <ul>{(linhas ? itensPlano(linhas, p.chave || 'gratis') : p.itens).map((i) => <li key={i}><Icone d={IC.check} t={16} /> {i}</li>)}</ul>
            {p.preco === 'R$ 0' ? <Link to="/entrar?cadastro" className="lp2-btn">Criar minha conta</Link> : !aberta ? <span className="lp2-btn contorno">Em breve</span> : <div className="lp2-pagar">
              <button className="lp2-btn" onClick={() => pagar(p.chave, 'pix')}>Pagar com Pix</button>
              <button className="lp2-btn contorno" onClick={() => pagar(p.chave, 'cartao')}>Cartão de crédito</button>
            </div>}
          </div>)}
        </div>
        <CompararPlanos />
        <p className="fc-intro"><Link to="/convite">Programas por convite: vagas, Passe na sua cidade e inscrição de Tester</Link></p>
        <p className="fc-intro">Pagamento por Pix ou cartão de crédito. No cartão, a renovação é automática; no Pix, você paga quando quiser renovar. Cancele quando quiser, sem multa. Desistência em até 7 dias da contratação, com devolução do valor (Lei nº 8.078/1990, art. 49). Leia os <a href="/termos">Termos de Uso</a> e a <a href="/privacidade">Política de Privacidade</a>.</p>
      </section>
      <footer className="lp2-rodape">
        <img src="/logo-assinatura.jpg" alt="DUCAI" />
        <div>Instituto Filosófico de Estudos e Práticas da Cultura Afro-Ameríndio Brasileira (IFECAB) · CNPJ 59.513.910/0001-10<br />Rua Meteoro, 395, Santa Mônica, Guarapari-ES, CEP 29.221-560 · <a href="mailto:contato@ducai.com.br">contato@ducai.com.br</a> · © {new Date().getFullYear()} DUCAI</div>
      </footer>
    </div>
  )
}
