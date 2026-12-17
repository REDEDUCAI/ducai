-- DUCAI 0047: fechamento do diário (visto do pedagogo, trava e desbloqueio), frequência alinhada ao calendário,
-- conteúdo só no dia da aula ou depois, recuperação final. Pedido do usuário em 17/12/2026.

create or replace function public.rede_da_turma(p_turma uuid) returns uuid language sql stable security definer set search_path = public as $$
  select e.rede_id from turmas t join escolas e on e.id = t.escola_id where t.id = p_turma
$$;
create or replace function public.tri_da_data(p_turma uuid, p_data date) returns int language sql stable security definer set search_path = public as $$
  select numero from trimestres where rede_id = rede_da_turma(p_turma) and p_data between inicio and fim limit 1
$$;

create table if not exists public.diario_fechamentos (
  turma_id uuid not null references public.turmas(id) on delete cascade,
  componente_id uuid not null references public.componentes(id),
  ano_letivo int not null,
  trimestre int not null check (trimestre between 1 and 3),
  estado text not null check (estado in ('conferido', 'desbloqueado')),
  conferido_por uuid references public.perfis(id), conferido_em timestamptz,
  desbloqueado_por uuid references public.perfis(id), desbloqueado_em timestamptz, motivo text,
  primary key (turma_id, componente_id, ano_letivo, trimestre)
);
alter table public.diario_fechamentos enable row level security;
create policy fech_ler on public.diario_fechamentos for select to authenticated using (le_diario(turma_id));
grant select on public.diario_fechamentos to authenticated;

-- Travado: conferido pelo pedagogo, ou trimestre encerrado (fim + dias de encerramento da rede) sem desbloqueio
create or replace function public.diario_travado(p_turma uuid, p_comp uuid, p_ano int, p_tri int) returns boolean language sql stable security definer set search_path = public as $$
  select case (select estado from diario_fechamentos where turma_id = p_turma and componente_id = p_comp and ano_letivo = p_ano and trimestre = p_tri)
    when 'conferido' then true
    when 'desbloqueado' then false
    else coalesce((select (now() at time zone 'America/Sao_Paulo')::date > t.fim + coalesce(r.dias_encerramento, 7)
                     from trimestres t join redes r on r.id = t.rede_id
                    where t.rede_id = rede_da_turma(p_turma) and t.ano_letivo = p_ano and t.numero = p_tri), false)
  end
$$;
grant execute on function public.diario_travado(uuid, uuid, int, int), public.tri_da_data(uuid, date), public.rede_da_turma(uuid) to authenticated;

-- Visto do pedagogo: "Conferido" fecha o diário do trimestre
create or replace function public.conferir_diario(p_turma uuid, p_comp uuid, p_ano int, p_tri int) returns void language plpgsql security definer set search_path = public as $$
begin
  if not gere_turma(p_turma) then raise exception 'Só o pedagogo ou o administrador confere o diário.'; end if;
  insert into diario_fechamentos (turma_id, componente_id, ano_letivo, trimestre, estado, conferido_por, conferido_em)
  values (p_turma, p_comp, p_ano, p_tri, 'conferido', auth.uid(), now())
  on conflict (turma_id, componente_id, ano_letivo, trimestre) do update set estado = 'conferido', conferido_por = auth.uid(), conferido_em = now();
end $$;
-- Desbloqueio para ajustes (pedagogo ou administrador/secretaria); volta a travar com novo "Conferido"
create or replace function public.desbloquear_diario(p_turma uuid, p_comp uuid, p_ano int, p_tri int, p_motivo text) returns void language plpgsql security definer set search_path = public as $$
begin
  if not gere_turma(p_turma) then raise exception 'Só o pedagogo ou o administrador desbloqueia o diário.'; end if;
  if length(trim(coalesce(p_motivo, ''))) < 5 then raise exception 'Informe o motivo do desbloqueio.'; end if;
  insert into diario_fechamentos (turma_id, componente_id, ano_letivo, trimestre, estado, desbloqueado_por, desbloqueado_em, motivo)
  values (p_turma, p_comp, p_ano, p_tri, 'desbloqueado', auth.uid(), now(), p_motivo)
  on conflict (turma_id, componente_id, ano_letivo, trimestre) do update set estado = 'desbloqueado', desbloqueado_por = auth.uid(), desbloqueado_em = now(), motivo = p_motivo;
end $$;
grant execute on function public.conferir_diario(uuid, uuid, int, int), public.desbloquear_diario(uuid, uuid, int, int, text) to authenticated;

-- Aula: só no dia ou depois; só em dia letivo do calendário da rede; respeita a trava
create or replace function public.diario_aula_regras() returns trigger language plpgsql security definer set search_path = public as $$
declare r record; rede uuid; tri int; ev text;
begin
  if tg_op = 'DELETE' then r := old; else r := new; end if;
  rede := rede_da_turma(r.turma_id);
  if tg_op <> 'DELETE' then
    if new.data > (now() at time zone 'America/Sao_Paulo')::date then raise exception 'A aula só pode ser registrada no dia ou depois dele.'; end if;
    if rede is not null then
      tri := tri_da_data(new.turma_id, new.data);
      if tri is null then raise exception 'A data % está fora dos trimestres do calendário escolar.', to_char(new.data, 'DD/MM/YYYY'); end if;
      select titulo into ev from calendario_eventos where rede_id = rede and new.data between inicio and fim
        and tipo in ('feriado', 'recesso', 'ferias', 'planejamento', 'conselho', 'recuperacao', 'reuniao') limit 1;
      if ev is not null then raise exception 'Dia sem aula no calendário escolar: %.', ev; end if;
      if extract(isodow from new.data) in (6, 7) and not exists (select 1 from calendario_eventos where rede_id = rede and new.data between inicio and fim and tipo in ('marco', 'avaliacao', 'outro')) then
        raise exception 'Sábado ou domingo só conta se for dia letivo no calendário escolar.'; end if;
    end if;
  end if;
  if rede is not null then
    tri := tri_da_data(r.turma_id, r.data);
    if tri is not null and diario_travado(r.turma_id, r.componente_id, extract(year from r.data)::int, tri) then
      raise exception 'O diário do %º trimestre está fechado. Peça ao pedagogo para desbloquear.', tri; end if;
  end if;
  return r;
end $$;
drop trigger if exists diario_aula_regras on public.diario_aulas;
create trigger diario_aula_regras before insert or update or delete on public.diario_aulas for each row execute function public.diario_aula_regras();

create or replace function public.diario_falta_trava() returns trigger language plpgsql security definer set search_path = public as $$
declare r record; a record; tri int;
begin
  if tg_op = 'DELETE' then r := old; else r := new; end if;
  select * into a from diario_aulas where id = r.aula_id;
  if found then
    tri := tri_da_data(a.turma_id, a.data);
    if tri is not null and diario_travado(a.turma_id, a.componente_id, extract(year from a.data)::int, tri) then
      raise exception 'O diário do %º trimestre está fechado. Peça ao pedagogo para desbloquear.', tri; end if;
  end if;
  return r;
end $$;
drop trigger if exists diario_falta_trava on public.diario_faltas;
create trigger diario_falta_trava before insert or update or delete on public.diario_faltas for each row execute function public.diario_falta_trava();

create or replace function public.notas_trava() returns trigger language plpgsql security definer set search_path = public as $$
declare r record; t uuid; c uuid; ano int; tri int;
begin
  if tg_op = 'DELETE' then r := old; else r := new; end if;
  if tg_table_name = 'notas_lancamentos' then
    select turma_id, componente_id, ano_letivo, trimestre into t, c, ano, tri from notas_avaliacoes where id = r.avaliacao_id;
    if not found then return r; end if;
  else
    t := r.turma_id; c := r.componente_id; ano := r.ano_letivo; tri := r.trimestre;
  end if;
  if diario_travado(t, c, ano, tri) then raise exception 'O diário do %º trimestre está fechado. Peça ao pedagogo para desbloquear.', tri; end if;
  return r;
end $$;
drop trigger if exists notas_trava on public.notas_avaliacoes;
create trigger notas_trava before insert or update or delete on public.notas_avaliacoes for each row execute function public.notas_trava();
drop trigger if exists notas_trava on public.notas_lancamentos;
create trigger notas_trava before insert or update or delete on public.notas_lancamentos for each row execute function public.notas_trava();
drop trigger if exists notas_trava on public.notas_recuperacao;
create trigger notas_trava before insert or update or delete on public.notas_recuperacao for each row execute function public.notas_trava();

-- Recuperação final (Regimento, arts. 144 a 146): após o ano letivo, vale 100 pontos; aprovado com 60
create table if not exists public.notas_recuperacao_final (
  turma_id uuid not null references public.turmas(id) on delete cascade,
  componente_id uuid not null references public.componentes(id),
  ano_letivo int not null,
  aluno_id uuid not null references public.alunos(id) on delete cascade,
  nota numeric(5,2) not null check (nota between 0 and 100),
  data date, conteudos text,
  atualizado_em timestamptz not null default now(),
  primary key (turma_id, componente_id, ano_letivo, aluno_id)
);
alter table public.notas_recuperacao_final enable row level security;
create policy recf_ler on public.notas_recuperacao_final for select to authenticated using (le_diario(turma_id));
create policy recf_gerir on public.notas_recuperacao_final for all to authenticated using (escreve_diario(turma_id, componente_id)) with check (escreve_diario(turma_id, componente_id));
grant select, insert, update, delete on public.notas_recuperacao_final to authenticated;

-- Alertas do sino: alunos com frequência abaixo de 75% e com nota do trimestre abaixo de 60% (avaliações já lançadas)
create or replace function public.alertas_diario() returns table (turma_id uuid, turma text, componente_id uuid, componente text, freq_baixa int, nota_baixa int)
language sql stable security definer set search_path = public as $$
  with pares as (
    select v.turma_id, v.componente_id from vinculos v where v.professor_id = auth.uid()
    union select turma_id, componente_id from notas_avaliacoes where gere_turma(turma_id)
    union select turma_id, componente_id from diario_aulas where gere_turma(turma_id)
  ),
  freq as (
    select p.turma_id, p.componente_id, al.id aluno_id, sum(a.aulas) aulas, coalesce(sum(f.faltas), 0) faltas
      from pares p join diario_aulas a on a.turma_id = p.turma_id and a.componente_id = p.componente_id
      join alunos al on al.turma_id = p.turma_id and al.ativo
      left join diario_faltas f on f.aula_id = a.id and f.aluno_id = al.id
     group by 1, 2, 3
  ),
  tri as (
    select p.turma_id, p.componente_id, l.aluno_id, av.trimestre, sum(l.nota) soma, count(*) n,
           (select count(*) from notas_avaliacoes x where x.turma_id = p.turma_id and x.componente_id = p.componente_id and x.trimestre = av.trimestre and x.ano_letivo = av.ano_letivo) total_av
      from pares p join notas_avaliacoes av on av.turma_id = p.turma_id and av.componente_id = p.componente_id
      join notas_lancamentos l on l.avaliacao_id = av.id
     group by 1, 2, 3, 4, av.ano_letivo
  ),
  baixa as (
    select t.turma_id, t.componente_id, t.aluno_id from tri t
      left join notas_recuperacao r on r.turma_id = t.turma_id and r.componente_id = t.componente_id and r.trimestre = t.trimestre and r.aluno_id = t.aluno_id
     where t.n = t.total_av and greatest(t.soma, coalesce(r.nota, 0)) < pontos_trimestre(t.trimestre) * 0.6
  )
  select p.turma_id, tu.nome, p.componente_id, c.nome,
         (select count(*) from freq f where f.turma_id = p.turma_id and f.componente_id = p.componente_id and f.aulas > 0 and (f.aulas - f.faltas)::numeric / f.aulas < 0.75)::int,
         (select count(distinct b.aluno_id) from baixa b where b.turma_id = p.turma_id and b.componente_id = p.componente_id)::int
    from pares p join turmas tu on tu.id = p.turma_id join componentes c on c.id = p.componente_id
$$;
grant execute on function public.alertas_diario() to authenticated;
select 'ok';
