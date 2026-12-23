import { useState } from 'react'

// Guia de uma página por função, para a tela e para o papel (A4 em pé, margem de 15 mm)
const PESSOAL = ['Conta Pessoal', [
    ['Para começar', [
      ['Minhas escolas', 'Turmas › Minhas escolas', 'Inclua as escolas onde você atua. Use o botão TROCAR VÍNCULO para mudar de escola.'],
      ['Minhas turmas', 'Turmas › Minhas turmas', 'Crie cada turma com série, turno e disciplinas, e inclua os alunos. Bastam o primeiro nome e o número da chamada.'],
    ]],
    ['No planejamento', [
      ['Plano trimestral', 'Planejamento › Plano trimestral', 'Escolha as habilidades e defina as avaliações. Na Conta Pessoal não há envio para aprovação.'],
      ['Plano semanal', 'Planejamento › Plano semanal', 'Monte a semana com habilidade, conteúdo e metodologia.'],
      ['Planner', 'Planejamento › Planner', 'Anote as prioridades e os compromissos da semana.'],
    ]],
    ['Em cada aula', [
      ['Chamada', 'Diário › Frequência', 'Marque só quem faltou. O registro é salvo sozinho.'],
      ['Conteúdos', 'Diário › Conteúdos das aulas', 'Confira o conteúdo e anote observações.'],
      ['DUCAI Sala', 'DUCAI Sala', 'Roleta, equipes, quiz, forca e cruzadinha para usar com a turma.'],
    ]],
    ['Nas avaliações', [
      ['Prova', 'Avaliação › Provas', 'Monte a prova com o banco de questões, imprima e corrija com a câmera do celular.'],
      ['Notas e boletim', 'Diário › Notas e Diário › Boletim', 'Lance as notas e emita o boletim da sua turma. Ele não substitui os documentos oficiais da escola.'],
    ]],
    ['Para se organizar', [
      ['Documentos', 'Planejamento › Documentos', 'Guarde textos em pastas e compartilhe quando quiser.'],
      ['Minha Jornada', 'Planejamento › Minha Jornada', 'Acompanhe o seu percurso de trabalho.'],
    ]],
  ]]

const GUIAS = {
  professor: ['Professor(a)', [
    ['No começo do trimestre', [
      ['Plano trimestral', 'Planejamento › Plano trimestral', 'Escolha as habilidades, defina as avaliações e envie para a aprovação do pedagogo.'],
    ]],
    ['Toda semana', [
      ['Plano semanal', 'Planejamento › Plano semanal', 'Monte o quadro da semana com habilidade, conteúdo e metodologia.'],
      ['Confirmação', 'Planejamento › Plano semanal', 'A partir da segunda-feira seguinte, toque em "Confirmar plano cumprido". Os conteúdos vão para o diário.'],
    ]],
    ['Em cada aula', [
      ['Chamada', 'Diário › Frequência', 'Todos começam presentes. Marque só quem faltou. O registro é salvo sozinho.'],
      ['Conduta', 'Acompanhamento › Registro rápido de conduta', 'Registre a participação e as ocorrências do Programa Nota 10.'],
    ]],
    ['Nas avaliações', [
      ['Prova', 'Avaliação › Provas', 'Monte a prova com o banco de questões, vincule à turma e imprima. A correção pode ser feita com a câmera do celular.'],
      ['Notas', 'Diário › Notas', 'Lance a nota de cada avaliação e, quando houver, a da avaliação paralela. Vale a maior.'],
    ]],
    ['Quando precisar', [
      ['Encaminhar aluno', 'Acompanhamento › Encaminhar aluno', 'Descreva a situação e escolha o pedagogo ou o coordenador de turno.'],
      ['Pendências', 'Diário › Minhas pendências', 'Veja o que falta registrar.'],
    ]],
  ]],
  pedagogo: ['Pedagogo(a)', [
    ['Todos os dias', [
      ['Início', 'Início', 'Comece pelos avisos e pelos encaminhamentos recebidos.'],
      ['Encaminhamentos', 'Acompanhamento › Encaminhamentos', 'Leia, atenda e registre a devolutiva ao professor, ou reencaminhe.'],
    ]],
    ['Toda semana', [
      ['Planos', 'Planejamento › Planos para aprovar', 'Aprove ou devolva com orientação.'],
      ['Aplicação', 'Planejamento › Acompanhamento da aplicação', 'Compare o que foi planejado com o que foi aplicado.'],
      ['Busca Ativa', 'Acompanhamento › Busca Ativa', 'Veja os alunos com muitas faltas e registre o contato com a família.'],
    ]],
    ['Durante o trimestre', [
      ['Avaliações', 'Acompanhamento › Avaliações', 'Confira as avaliações aplicadas, as notas lançadas e as paralelas pendentes.'],
      ['Intervenções', 'Acompanhamento › Intervenções pedagógicas', 'Registre o que foi feito para apoiar cada aluno.'],
      ['Educação especial', 'Escola › Educação especial (PEI)', 'Preencha o PEI de cada semestre com os professores e aprove os que foram enviados. Laudos são sigilosos e a DUCAI registra quem os abre.'],
    ]],
    ['No fim do trimestre', [
      ['Conselho de classe', 'Acompanhamento › Conselho de classe', 'Registre as análises e os encaminhamentos.'],
      ['Diário', 'Diário › Notas', 'Confira o diário de cada turma e disciplina. Depois de conferido, ele fica fechado.'],
      ['Painel', 'Acompanhamento › Painel da escola', 'Acompanhe a situação geral das turmas.'],
    ]],
  ]],
  secretaria: ['Secretaria escolar', [
    ['Antes das aulas', [
      ['Estrutura da escola', 'Escola › Estrutura da escola', 'Confira turnos, turmas e dados da escola.'],
      ['Equipe', 'Escola › Pedagogos e Coordenadores', 'Cadastre a equipe e defina o turno de cada pessoa.'],
      ['Supervisor e orientador', 'Escola › Turmas', 'Defina o pedagogo de cada turma. Só a secretaria faz isso.'],
      ['Timbrado', 'Escola › Timbrado da escola', 'Inclua a logomarca, o endereço e os contatos que saem nos documentos.'],
    ]],
    ['Durante o ano', [
      ['Matrícula', 'Escola › Nova matrícula', 'Cadastre ou transfira o aluno para a turma.'],
      ['Alunos', 'Escola › Alunos', 'Atualize os dados do cadastro e consulte o histórico.'],
      ['Busca Ativa', 'Acompanhamento › Busca Ativa', 'Acompanhe as faltas e os contatos com as famílias.'],
      ['Documentos', 'Diário › Emitir boletim', 'Emita os boletins. Os demais documentos estão em Acompanhamento › Central de relatórios.'],
    ]],
    ['No fim do ano', [
      ['Virada do ano letivo', 'Escola › Virada do ano letivo', 'Confira os resultados finais antes de passar os alunos para o ano seguinte.'],
    ]],
  ]],
}

export default function Guia({ gestor, secretaria, pessoal }) {
  const [f, setF] = useState(secretaria ? 'secretaria' : gestor ? 'pedagogo' : 'professor')
  const [nome, partes] = pessoal ? PESSOAL : GUIAS[f]
  return (
    <section className="guia">
      <div className="linha nao-imprimir">
        <div className="abas">{!pessoal && Object.entries(GUIAS).map(([k, [n]]) => <button key={k} className={f === k ? '' : 'link'} onClick={() => setF(k)}>{n}</button>)}</div>
        <button onClick={() => window.print()}>🖨️ Imprimir ou salvar em PDF</button>
      </div>
      <div className="topo-pagina">
        <h2>Guia rápido da DUCAI · {nome}</h2>
        <p className="dica">Tudo o que é digitado fica salvo automaticamente. Acesse por ducai.com.br, no computador ou no celular.</p>
      </div>
      {partes.map(([t, itens]) => <div key={t} className="guia-parte"><h3>{t}</h3>
        <ul>{itens.map(([a, onde, d]) => <li key={a}><b>{a}</b> <span className="guia-onde">{onde}</span><br />{d}</li>)}</ul></div>)}
      <p className="dica">Dúvidas: contato@ducai.com.br</p>
    </section>
  )
}
