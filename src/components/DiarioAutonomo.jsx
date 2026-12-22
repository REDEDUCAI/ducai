import { Link } from 'react-router-dom'

// Diário da conta autônoma: controle pessoal do professor, sem fechamento, assinatura ou aprovação
export const AvisoDiario = () => <p className="dica">Diário para o seu controle pessoal: só você vê. Ele não substitui o diário oficial da sua escola ou rede.</p>

export const SemAlunos = ({ turma }) => <p className="aviso">Esta turma ainda não tem alunos cadastrados {turma.dono_id ? <>(<Link to={'/turmas/' + turma.id}>incluir alunos</Link>)</> : '(Escola › Alunos)'}.</p>
