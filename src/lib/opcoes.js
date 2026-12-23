import { ANO_LETIVO, colunaComps } from './ano'
import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import { modoDe, escolaAtiva } from './modo'

// Pares turma + componente que o usuário pode planejar (professor) ou acompanhar (gestor)
export function useOpcoes(perfil) {
  const autonomo = modoDe(perfil) === 'autonomo'
  const gestor = !autonomo && (perfil.papel === 'pedagogo' || perfil.papel === 'admin')
  const listaTudo = gestor || (!autonomo && perfil.secretaria)
  const [opcoes, setOpcoes] = useState(null)
  useEffect(() => {
    if (listaTudo) {
      Promise.all([
        supabase.from('turmas').select('id,nome,serie,turno,pedagogo_id,escola_id,dono_id').is('dono_id', null).eq('ano_letivo', ANO_LETIVO).eq('liberada', true).order('nome'),
        supabase.from('componentes').select('id,codigo,nome').eq(colunaComps(), true).order('nome'),
        supabase.from('vinculos').select('turma_id,componente_id,professor_id,perfis(nome)'),
      ]).then(([t, c, v]) => {
        const prof = Object.fromEntries((v.data || []).map((x) => [x.turma_id + x.componente_id, x]))
        setOpcoes((t.data || []).flatMap((tu) => (c.data || []).map((co) => ({ turma: tu, comp: co, professor: prof[tu.id + co.id]?.perfis?.nome, professorId: prof[tu.id + co.id]?.professor_id }))))
      })
    } else {
      supabase.from('vinculos').select('turmas(id,nome,serie,turno,semestre,pedagogo_id,escola_id,dono_id,ano_letivo,arquivada,timbre_rede,escolas(nome,rede_id,uf)), componentes(id,codigo,nome)').eq('professor_id', perfil.id)
        .then(({ data }) => setOpcoes((data || []).map((x) => ({ turma: x.turmas, comp: x.componentes })).filter((o) => o.turma && !o.turma.arquivada && o.turma.ano_letivo === ANO_LETIVO && !!o.turma.dono_id === autonomo && (!escolaAtiva(perfil) || o.turma.escola_id === escolaAtiva(perfil))).sort((a, b) => a.turma.nome.localeCompare(b.turma.nome))))
    }
  }, [])
  return { gestor, opcoes }
}

export const chave = (o) => o.turma.id + '|' + o.comp.id
export const rotulo = (o) => `${o.turma.nome}${o.turma.dono_id ? ' (minha turma)' : ''} · ${o.comp.nome}${o.professor ? ' · ' + o.professor : ''}`
