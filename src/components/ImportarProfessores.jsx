import { colunaComps } from '../lib/ano'
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { TURNOS } from '../lib/turnos'

const sem = (t) => (t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()
const COLS = { nome: /^nome/, email: /^e-?mail/, telefone: /^telefone|^whats/, matricula: /^matricula/, vinculo_funcional: /^vinculo/, carga_horaria: /^carga/, formacao: /^formacao/, pos_graduacao: /^pos/, disciplinas: /^disciplina/, turnos: /^turno/ }

// Importa fichas de professores de uma planilha .xlsx (modelo em /modelo-professores.xlsx)
export default function ImportarProfessores({ onFim }) {
  const { perfil } = useSessao()
  const [comps, setComps] = useState([])
  const [previa, setPrevia] = useState(null)
  const [msg, setMsg] = useState('')
  useEffect(() => { supabase.from('componentes').select('codigo,nome').eq(colunaComps(), true).then(({ data }) => setComps(data || [])) }, [])

  async function ler(e) {
    const arq = e.target.files[0]; e.target.value = ''
    if (!arq) return
    if (!/\.xlsx$/i.test(arq.name)) return setMsg('Use uma planilha do Excel no formato .xlsx.')
    try {
      const { readSheet } = await import('read-excel-file/browser')
      const linhas = (await readSheet(arq)).map((l) => l.map((c) => (c == null ? '' : String(c).trim())))
      const iCab = linhas.findIndex((l) => l.some((c) => /^nome/i.test(c)))
      if (iCab < 0) return setMsg('Não encontrei o cabeçalho. Use o modelo de planilha.')
      const idx = Object.fromEntries(Object.entries(COLS).map(([k, re]) => [k, linhas[iCab].findIndex((c) => re.test(sem(c)))]))
      const val = (l, k) => (idx[k] >= 0 ? l[idx[k]] : '')
      const itens = linhas.slice(iCab + 1).filter((l) => val(l, 'nome') && !/^exemplo/i.test(val(l, 'nome'))).map((l) => {
        const disc = val(l, 'disciplinas').split(/[;,/]/).map(sem).filter(Boolean)
        const tur = val(l, 'turnos').split(/[;,/]/).map(sem).filter(Boolean)
        return {
          nome: val(l, 'nome'), email: val(l, 'email').toLowerCase(), telefone: val(l, 'telefone'), matricula: val(l, 'matricula'),
          vinculo_funcional: val(l, 'vinculo_funcional'), carga_horaria: val(l, 'carga_horaria'), formacao: val(l, 'formacao'), pos_graduacao: val(l, 'pos_graduacao'),
          disciplinas: comps.filter((c) => disc.some((d) => d === sem(c.nome) || d === sem(c.codigo))).map((c) => c.codigo),
          turnos: TURNOS.filter((t) => tur.includes(sem(t))),
        }
      })
      const ruins = itens.filter((x) => !/^\S+@\S+\.\S+$/.test(x.email))
      if (ruins.length) return setMsg('E-mail ausente ou inválido para: ' + ruins.map((x) => x.nome).join(', ') + '.')
      setPrevia(itens); setMsg('')
    } catch (err) { setMsg('Não foi possível ler a planilha: ' + err.message) }
  }
  async function confirmar() {
    const { error } = await supabase.from('fichas_professores').insert(previa.map((x) => ({ ...x, escola_id: perfil.escola_id, criado_por: perfil.id })))
    setMsg(error ? 'Erro: ' + (error.code === '23505' ? 'algum e-mail já tem ficha cadastrada.' : error.message) : `${previa.length} professor(es) importado(s).`)
    if (!error) { setPrevia(null); onFim?.() }
  }
  const nomeComp = (c) => comps.find((x) => x.codigo === c)?.nome || c
  return (
    <div className="cartao">
      <h3>Importar professores por planilha</h3>
      <p className="dica">Colunas: Nome, E-mail, Telefone, Matrícula, Vínculo funcional, Carga horária, Formação, Pós-graduação, Disciplinas e Turnos (separe vários com ponto e vírgula). <a href="/modelo-professores.xlsx" download>Baixar modelo</a></p>
      <input type="file" accept=".xlsx" onChange={ler} />
      {previa && (
        <>
          <table><thead><tr><th>Nome</th><th>E-mail</th><th>Disciplinas</th><th>Turnos</th></tr></thead>
            <tbody>{previa.map((x, i) => <tr key={i}><td>{x.nome}</td><td>{x.email}</td><td>{x.disciplinas.map(nomeComp).join(', ') || <span className="aviso-mini">nenhuma reconhecida</span>}</td><td>{x.turnos.join(', ')}</td></tr>)}</tbody></table>
          <button onClick={confirmar}>Confirmar importação de {previa.length}</button> <button className="link" onClick={() => setPrevia(null)}>Cancelar</button>
        </>
      )}
      {msg && <p className="aviso">{msg}</p>}
    </div>
  )
}
