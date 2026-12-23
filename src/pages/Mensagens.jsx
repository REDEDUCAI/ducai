import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

// Administração › Mensagens: o que chegou pelo Fale conosco da página inicial (só admin).
export default function Mensagens() {
  const [lista, setLista] = useState(null)
  const [filtro, setFiltro] = useState('novas')
  const ler = () => supabase.from('contatos').select('*').order('criado_em', { ascending: false }).then(({ data }) => setLista(data || []))
  useEffect(() => { ler() }, [])
  const muda = async (c, k, v) => { await supabase.from('contatos').update({ [k]: v }).eq('id', c.id); ler() }
  if (!lista) return <p>Carregando...</p>
  const ls = lista.filter((c) => filtro === 'todas' || !c.lida)
  return (
    <section>
      <div className="topo-pagina">
        <h2>Mensagens do Fale conosco</h2>
        <div className="linha abas">
          <button className={filtro === 'novas' ? '' : 'link'} onClick={() => setFiltro('novas')}>Novas ({lista.filter((c) => !c.lida).length})</button>
          <button className={filtro === 'todas' ? '' : 'link'} onClick={() => setFiltro('todas')}>Todas ({lista.length})</button>
        </div>
      </div>
      {!ls.length && <p className="dica">Nenhuma mensagem {filtro === 'novas' ? 'nova' : ''}.</p>}
      {ls.map((c) => (
        <div key={c.id} className={'cartao' + (c.lida ? '' : ' b-verde')}>
          <div className="linha entre"><b>{c.nome}</b><small className="dica">{new Date(c.criado_em).toLocaleString('pt-BR')}</small></div>
          <p className="dica">{c.assunto} · <a href={`mailto:${c.email}?subject=${encodeURIComponent('DUCAI: ' + (c.assunto || 'contato'))}`}>{c.email}</a>{c.telefone ? ' · ' + c.telefone : ''}</p>
          <p style={{ whiteSpace: 'pre-wrap' }}>{c.mensagem}</p>
          <div className="linha">
            <button className="link" onClick={() => muda(c, 'lida', !c.lida)}>{c.lida ? 'Marcar como nova' : '✓ Marcar como lida'}</button>
            <input placeholder="Anotação (ex.: respondido em…)" defaultValue={c.observacao || ''} onBlur={(e) => e.target.value !== (c.observacao || '') && muda(c, 'observacao', e.target.value)} style={{ flex: 1 }} />
          </div>
        </div>
      ))}
    </section>
  )
}
