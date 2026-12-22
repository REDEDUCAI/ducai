// PEI no modelo da rede de Guarapari (Educação Especial, 2026): as mesmas 14 seções na tela, na prévia, no PDF e no Word.
// tipo: texto, data, area, simnao, unico (uma opção), varios (várias opções). quando: só aparece se o campo indicado for "sim".
// restrita: dados familiares e de saúde (LGPD, arts. 11 e 14). fim: preenchida no fechamento do semestre, mesmo com o PEI aprovado.
export const SECOES = [
  { n: 1, titulo: 'Identificação do(a) estudante', campos: [
    { k: 'condicao', t: 'Deficiência/Transtorno/Condição' },
    { k: 'investigacao', t: 'Aluno(a) em investigação', tipo: 'simnao', meia: true },
    { k: 'consulta_medica', t: 'Data da consulta médica', tipo: 'data', quando: 'investigacao', meia: true },
    { k: 'professor_especializado', t: 'Professor(a) especializado(a)' },
    { k: 'pedagogo', t: 'Pedagogo(a)' },
    { k: 'diretor', t: 'Diretor(a)' },
    { k: 'data_elaboracao', t: 'Data de elaboração', tipo: 'data', meia: true },
    { k: 'data_revisao', t: 'Data de revisão', tipo: 'data', meia: true, fim: true },
  ] },
  { n: 2, titulo: 'Dados familiares', restrita: true, campos: [
    { k: 'mae', t: 'Nome da mãe' },
    { k: 'pai', t: 'Nome do pai' },
    { k: 'responsavel', t: 'Responsável pelo aluno' },
    { k: 'telefone', t: 'Telefone', meia: true },
    { k: 'celular', t: 'Celular', meia: true },
    { k: 'endereco', t: 'Endereço' },
    { k: 'quem_leva', t: 'Quem costuma trazê-lo e buscá-lo?' },
  ] },
  { n: 3, titulo: 'Informações de saúde e desenvolvimento', campos: [
    { k: 'medicamentos', t: 'Faz uso de medicamentos', tipo: 'simnao', restrito: true },
    { k: 'medicamentos_nomes', t: 'Nome dos medicamentos', quando: 'medicamentos', restrito: true },
    { k: 'alimentacao', t: 'Possui necessidade de alimentação especial?', tipo: 'simnao', restrito: true },
    { k: 'alimentacao_desc', t: 'Descrição da alimentação especial', quando: 'alimentacao', restrito: true },
    { k: 'terapia', t: 'Realiza acompanhamento clínico terapêutico?', tipo: 'simnao', restrito: true },
    { k: 'terapia_profissionais', t: 'É acompanhado por quais profissionais?', quando: 'terapia', restrito: true },
    { k: 'caee', t: 'Frequenta Centro de Atendimento Educacional Especializado (CAEE)?', tipo: 'varios', opcoes: ['Apae', 'Pestalozzi', 'Outro'], restrito: true },
    { k: 'caee_outro', t: 'Outro CAEE. Qual?', quandoTem: ['caee', 'Outro'], restrito: true },
    { k: 'ase', t: 'Necessita de auxiliar de serviço escolar (ASE)?', tipo: 'simnao' },
  ] },
  { n: 4, titulo: 'Histórico de escolaridade', campos: [
    { k: 'idade_inicio', t: 'Idade de início da escolarização' },
    { k: 'apoio_casa', t: 'Recebe apoio pedagógico em casa?', tipo: 'simnao', meia: true },
    { k: 'apoio_casa_quem', t: 'Se sim, de quem?', quando: 'apoio_casa', meia: true },
    { k: 'dificuldades_familia', t: 'Quais as dificuldades escolares percebidas pela família?', tipo: 'area' },
    { k: 'dificuldades_acompanhadas', t: 'As dificuldades apresentadas foram acompanhadas por algum profissional?', tipo: 'simnao', meia: true },
    { k: 'dificuldades_profissional', t: 'Se sim, por qual profissional?', quando: 'dificuldades_acompanhadas', meia: true },
    { k: 'repetiu', t: 'Repetiu alguma série?', tipo: 'simnao', meia: true },
    { k: 'repetiu_qual', t: 'Se sim, qual?', quando: 'repetiu', meia: true },
    { k: 'extraescolares', t: 'O(a) aluno(a) faz atividades extraescolares? Qual?' },
    { k: 'aee_contraturno', t: 'A família tem interesse em matricular o(a) filho(a) no AEE no contraturno?', tipo: 'simnao' },
  ] },
  { n: 5, titulo: 'Recursos de acessibilidade utilizados', campos: [
    { k: 'acess', t: 'Recursos', tipo: 'varios', opcoes: ['Tecnologia Assistiva', 'Comunicação Aumentativa e Alternativa', 'Recursos de Baixa Tecnologia', 'Recursos Ópticos', 'Recursos Táteis', 'Libras', 'Braille', 'Materiais Adaptados', 'Outros'] },
    { k: 'acess_desc', t: 'Descrição' },
  ] },
  { n: 6, titulo: 'Acompanhamento e monitoramento do PEI', campos: [
    { k: 'monitoramento', t: 'Periodicidade', tipo: 'unico', opcoes: ['Semanal', 'Quinzenal', 'Mensal', 'Trimestral'] },
  ] },
  { n: 7, titulo: 'Conhecimentos/Habilidades/Afinidades', dica: 'Descrever as potencialidades do aluno, interesses e estratégias que favorecem seu aprendizado.', campos: [{ k: 'potencialidades', tipo: 'area' }] },
  { n: 8, titulo: 'Limitações/Barreiras', dica: 'Apontar dificuldades no ambiente escolar que dificultam ou impactam o aprendizado do aluno.', campos: [{ k: 'barreiras', tipo: 'area' }] },
  { n: 9, titulo: 'Objetivos pedagógicos e habilidades prioritárias', dica: 'Registrar as habilidades e competências prioritárias a serem desenvolvidas, ampliadas ou consolidadas pelo estudante, em consonância com suas necessidades educacionais, potencialidades e o currículo da etapa de ensino.', campos: [{ k: 'objetivos', tipo: 'area' }, { k: 'habilidades', tipo: 'habilidades' }] },
  { n: 10, titulo: 'Metodologias e adaptações do planejamento pedagógico', dica: 'Descrever as propostas de adaptações e adequações planejadas pelo professor regente e pelo professor da Educação Especial para esse período.', campos: [{ k: 'metodologias', tipo: 'area' }] },
  { n: 11, titulo: 'Medidas de acessibilidade avaliativa', dica: 'Registrar as adaptações dos instrumentos utilizados, tempo ampliado, provas adaptadas, avaliação oral, registros fotográficos, observação direta, portfólios, entre outros.', campos: [{ k: 'avaliacao_acessivel', tipo: 'area' }] },
  { n: 12, titulo: 'Avaliação do período', dica: 'Registrar os avanços e dificuldades do aluno, destacando melhorias acadêmicas, sociais e emocionais, além da eficácia das estratégias aplicadas.', campos: [{ k: 'avaliacao_periodo', tipo: 'area', fim: true }] },
  { n: 13, titulo: 'Devolutivas à família', campos: [{ k: 'devolutivas', tipo: 'area', fim: true }] },
  { n: 14, titulo: 'Objetivos para o próximo período letivo', campos: [{ k: 'proximos_objetivos', tipo: 'area', fim: true }] },
]
export const ASSINATURAS = ['Responsável', 'Professor Regente', 'Professor de Educação Especial', 'Pedagogo', 'Diretor']

export const visivel = (c, d) => (c.quando ? d[c.quando] === 'sim' : c.quandoTem ? (d[c.quandoTem[0]] || []).includes(c.quandoTem[1]) : true)
export const vazio = (v) => v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length)
// O que ainda falta para enviar ao pedagogo: o planejamento (seções 7 a 11). As seções 12 a 14 são do fechamento do semestre.
export const faltaParaEnviar = (d) => SECOES.filter((s) => s.n >= 7 && s.n <= 11 && s.campos.every((c) => vazio(typeof d[c.k] === 'string' ? d[c.k].trim() : d[c.k]))).map((s) => `${s.n}. ${s.titulo}`)
export function idade(nasc, hoje = new Date()) {
  if (!nasc) return null
  const [a, m, d] = nasc.slice(0, 10).split('-').map(Number)
  return hoje.getFullYear() - a - (hoje.getMonth() + 1 < m || (hoje.getMonth() + 1 === m && hoje.getDate() < d) ? 1 : 0)
}
// Do 1º para o 2º semestre: leva identificação e planejamento; datas e fechamento começam em branco
export const paraCopiar = (d) => Object.fromEntries(SECOES.flatMap((s) => s.campos).filter((c) => !c.fim && c.k !== 'data_elaboracao' && !vazio(d[c.k])).map((c) => [c.k, d[c.k]]))
