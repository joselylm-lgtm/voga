-- =====================================================================
-- VOGA — Agency Management System
-- Esquema inicial: multiagência (pronto para comercialização), cargos,
-- clientes, arquivos, demandas, produção mensal em etapas, correções,
-- metas, calendário e histórico automático. Tudo protegido por RLS.
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------- Tipos ----------
create type public.user_role as enum ('ceo','gestao','social','designer','videomaker','editor','cliente');
create type public.contract_status as enum ('onboarding','ativo','pausado','encerrado');
create type public.demand_status as enum ('aberta','andamento','revisao','aprovacao','correcao','concluida');
create type public.demand_priority as enum ('baixa','media','alta','urgente');
create type public.demand_type as enum ('card','carrossel','video','stories','gravacao','planejamento','roteiro','outro');
create type public.stage_status as enum ('aguardando','andamento','concluida','ajustes');
create type public.correction_status as enum ('pendente','andamento','resolvida');
create type public.correction_origin as enum ('interna','cliente');
create type public.approval_status as enum ('nao_enviado','pendente','aprovado','ajustes');
create type public.goal_scope as enum ('agencia','colaborador');
create type public.goal_metric as enum ('entregas','no_prazo','producoes','manual');

-- ---------- Agências (tenant) ----------
create table public.agencies (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Minha agência',
  stage_days int[] not null default '{3,3,3,1,2}',   -- dias úteis por etapa (1..5)
  holidays date[] not null default '{}',
  created_at timestamptz not null default now()
);

-- ---------- Perfis (1:1 com auth.users) ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  agency_id uuid not null references public.agencies(id) on delete cascade,
  full_name text not null default '',
  email text not null default '',
  role public.user_role not null default 'social',
  client_id uuid,                       -- só para o cargo "cliente"
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index on public.profiles(agency_id);

-- ---------- Convites ----------
create table public.invites (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies(id) on delete cascade,
  email text not null,
  full_name text not null default '',
  role public.user_role not null,
  client_id uuid,
  created_by uuid references public.profiles(id) on delete set null,
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index invites_open_email on public.invites(lower(email)) where accepted_at is null;

-- ---------- Clientes ----------
create table public.clients (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies(id) on delete cascade,
  company_name text not null,
  contact_name text,
  phone text, whatsapp text, email text,
  instagram text, facebook text, tiktok text, website text,
  address text, segment text,
  contract_start date,
  contract_status public.contract_status not null default 'ativo',
  services text[] not null default '{}',
  monthly_cards int not null default 0,
  monthly_videos int not null default 0,
  monthly_stories int not null default 0,
  monthly_recordings int not null default 0,
  social_media_id uuid references public.profiles(id) on delete set null,
  strategy jsonb not null default '{}',   -- identidade estratégica
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.clients(agency_id);
alter table public.profiles add constraint profiles_client_fk foreign key (client_id) references public.clients(id) on delete set null;
alter table public.invites  add constraint invites_client_fk  foreign key (client_id) references public.clients(id) on delete cascade;

-- Dados sensíveis (só CEO/gestão): valor mensal e observações internas
create table public.client_private (
  client_id uuid primary key references public.clients(id) on delete cascade,
  agency_id uuid not null references public.agencies(id) on delete cascade,
  monthly_fee numeric(12,2),
  internal_notes text
);

-- ---------- Produção mensal ----------
create table public.productions (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  month date not null,                         -- primeiro dia do mês
  current_stage int not null default 1 check (current_stage between 1 and 6), -- 6 = pronto p/ publicação
  social_id uuid references public.profiles(id) on delete set null,
  designer_id uuid references public.profiles(id) on delete set null,
  videomaker_id uuid references public.profiles(id) on delete set null,
  editor_id uuid references public.profiles(id) on delete set null,
  approval_status public.approval_status not null default 'nao_enviado',
  approval_comment text,
  approved_at timestamptz,
  approved_by uuid references public.profiles(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (client_id, month)
);
create index on public.productions(agency_id, month);

create table public.production_stages (
  id uuid primary key default gen_random_uuid(),
  production_id uuid not null references public.productions(id) on delete cascade,
  agency_id uuid not null references public.agencies(id) on delete cascade,
  stage int not null check (stage between 1 and 5),
  status public.stage_status not null default 'aguardando',
  started_on date,
  due_on date,
  completed_on date,
  checklist jsonb not null default '{}',
  notes text not null default '',
  unique (production_id, stage)
);

-- ---------- Demandas ----------
create table public.demands (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  production_id uuid references public.productions(id) on delete set null,
  title text not null,
  description text,
  type public.demand_type not null default 'outro',
  priority public.demand_priority not null default 'media',
  status public.demand_status not null default 'aberta',
  assignee_id uuid references public.profiles(id) on delete set null,
  due_date date,
  completed_on date,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.demands(agency_id, status);
create index on public.demands(assignee_id);

create table public.demand_comments (
  id uuid primary key default gen_random_uuid(),
  demand_id uuid not null references public.demands(id) on delete cascade,
  agency_id uuid not null references public.agencies(id) on delete cascade,
  author_id uuid references public.profiles(id) on delete set null,
  body text not null,
  created_at timestamptz not null default now()
);

-- ---------- Correções ----------
create table public.corrections (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  demand_id uuid references public.demands(id) on delete set null,
  production_id uuid references public.productions(id) on delete set null,
  description text not null,
  origin public.correction_origin not null default 'interna',
  status public.correction_status not null default 'pendente',
  assignee_id uuid references public.profiles(id) on delete set null,
  requested_by uuid references public.profiles(id) on delete set null,
  due_date date,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.corrections(agency_id, status);

-- ---------- Arquivos ----------
create table public.client_files (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  folder text not null default 'Arquivos diversos',
  name text not null,
  storage_path text not null unique,
  mime text,
  size bigint,
  production_id uuid references public.productions(id) on delete set null,
  stage int,
  demand_id uuid references public.demands(id) on delete set null,
  uploaded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.client_files(client_id);

-- ---------- Metas ----------
create table public.goals (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies(id) on delete cascade,
  title text not null,
  scope public.goal_scope not null default 'agencia',
  profile_id uuid references public.profiles(id) on delete cascade,
  metric public.goal_metric not null default 'entregas',
  target numeric not null default 0,
  current_value numeric not null default 0,   -- usado quando metric = manual
  period date not null,                       -- primeiro dia do mês
  created_at timestamptz not null default now()
);

-- ---------- Calendário ----------
create table public.events (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies(id) on delete cascade,
  title text not null,
  date date not null,
  time time,
  type text not null default 'Reunião',
  client_id uuid references public.clients(id) on delete cascade,
  owner_id uuid references public.profiles(id) on delete set null,
  notes text,
  created_at timestamptz not null default now()
);

-- ---------- Histórico ----------
create table public.activity_log (
  id bigint generated always as identity primary key,
  agency_id uuid not null references public.agencies(id) on delete cascade,
  client_id uuid references public.clients(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  details text,
  entity text,
  entity_id uuid,
  created_at timestamptz not null default now()
);
create index on public.activity_log(client_id, created_at desc);
create index on public.activity_log(agency_id, created_at desc);

-- =====================================================================
-- Funções auxiliares (security definer para evitar recursão de RLS)
-- =====================================================================
create or replace function public.my_agency() returns uuid
language sql stable security definer set search_path = public as $$
  select agency_id from profiles where id = auth.uid() and active
$$;

create or replace function public.my_role() returns public.user_role
language sql stable security definer set search_path = public as $$
  select role from profiles where id = auth.uid() and active
$$;

create or replace function public.my_client() returns uuid
language sql stable security definer set search_path = public as $$
  select client_id from profiles where id = auth.uid() and active
$$;

create or replace function public.is_manager() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(my_role() in ('ceo','gestao'), false)
$$;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(my_role() <> 'cliente', false)
$$;

-- Quem pode ver um cliente
create or replace function public.can_see_client(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from clients c
    where c.id = cid and c.agency_id = my_agency() and (
      is_manager()
      or (my_role() = 'cliente' and my_client() = c.id)
      or (my_role() = 'social' and c.social_media_id = auth.uid())
      or exists (select 1 from productions p where p.client_id = c.id and auth.uid() in (p.social_id, p.designer_id, p.videomaker_id, p.editor_id))
      or exists (select 1 from demands d where d.client_id = c.id and (d.assignee_id = auth.uid() or d.created_by = auth.uid()))
      or exists (select 1 from corrections k where k.client_id = c.id and k.assignee_id = auth.uid())
    )
  )
$$;

-- Quem pode ver uma produção
create or replace function public.can_see_production(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from productions p join clients c on c.id = p.client_id
    where p.id = pid and p.agency_id = my_agency() and (
      is_manager()
      or auth.uid() in (p.social_id, p.designer_id, p.videomaker_id, p.editor_id)
      or (my_role() = 'social' and c.social_media_id = auth.uid())
      or (my_role() = 'cliente' and my_client() = p.client_id)
    )
  )
$$;

-- Quem pode editar uma etapa
create or replace function public.can_edit_stage(pid uuid, st int) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from productions p join clients c on c.id = p.client_id
    where p.id = pid and p.agency_id = my_agency() and (
      is_manager()
      or (st in (1,4,5) and (p.social_id = auth.uid() or c.social_media_id = auth.uid()))
      or (st = 2 and auth.uid() in (p.designer_id, p.videomaker_id))
      or (st = 3 and p.editor_id = auth.uid())
    )
  )
$$;

-- Soma dias úteis (seg–sex), ignorando feriados da agência
create or replace function public.add_business_days(d date, n int, hol date[]) returns date
language plpgsql immutable as $$
declare r date := d; k int := 0;
begin
  while k < n loop
    r := r + 1;
    if extract(isodow from r) < 6 and not (r = any(coalesce(hol,'{}'))) then k := k + 1; end if;
  end loop;
  return r;
end $$;

create or replace function public.log_activity(p_client uuid, p_action text, p_details text, p_entity text, p_entity_id uuid)
returns void language sql security definer set search_path = public as $$
  insert into activity_log(agency_id, client_id, actor_id, action, details, entity, entity_id)
  select c.agency_id, c.id, auth.uid(), p_action, p_details, p_entity, p_entity_id from clients c where c.id = p_client
$$;

-- =====================================================================
-- Cadastro: convite → entra na agência; sem convite → cria agência (CEO)
-- =====================================================================
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare inv invites; ag uuid;
begin
  select * into inv from invites where lower(email) = lower(new.email) and accepted_at is null limit 1;
  if found then
    insert into profiles(id, agency_id, full_name, email, role, client_id)
    values (new.id, inv.agency_id, coalesce(nullif(inv.full_name,''), new.raw_user_meta_data->>'full_name', ''), new.email, inv.role, inv.client_id);
    update invites set accepted_at = now() where id = inv.id;
  else
    insert into agencies(name) values (coalesce(nullif(new.raw_user_meta_data->>'agency_name',''), 'Minha agência')) returning id into ag;
    insert into profiles(id, agency_id, full_name, email, role)
    values (new.id, ag, coalesce(new.raw_user_meta_data->>'full_name',''), new.email, 'ceo');
  end if;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- =====================================================================
-- Regras de negócio (RPC)
-- =====================================================================

-- Cria o ciclo mensal com as 5 etapas e prazos em dias úteis
create or replace function public.create_production(
  p_client uuid, p_month date, p_start date,
  p_social uuid, p_designer uuid, p_videomaker uuid, p_editor uuid
) returns uuid language plpgsql security definer set search_path = public as $$
declare ag agencies; pid uuid; s int;
begin
  if not (is_manager() or (my_role() = 'social' and exists(select 1 from clients where id = p_client and social_media_id = auth.uid()))) then
    raise exception 'Sem permissão para criar produção';
  end if;
  select a.* into ag from agencies a join clients c on c.agency_id = a.id where c.id = p_client and a.id = my_agency();
  if not found then raise exception 'Cliente não encontrado'; end if;

  insert into productions(agency_id, client_id, month, social_id, designer_id, videomaker_id, editor_id, created_by)
  values (ag.id, p_client, date_trunc('month', p_month)::date, p_social, p_designer, p_videomaker, p_editor, auth.uid())
  returning id into pid;

  for s in 1..5 loop
    insert into production_stages(production_id, agency_id, stage, status, started_on, due_on)
    values (pid, ag.id, s,
      case when s = 1 then 'andamento'::stage_status else 'aguardando'::stage_status end,
      case when s = 1 then p_start end,
      case when s = 1 then add_business_days(p_start, ag.stage_days[1], ag.holidays) end);
  end loop;

  perform log_activity(p_client, 'Produção mensal criada', to_char(p_month, 'MM/YYYY'), 'production', pid);
  return pid;
end $$;

-- Conclui a etapa atual e inicia a próxima (etapa 4 → envia para aprovação)
create or replace function public.advance_stage(p_production uuid) returns void
language plpgsql security definer set search_path = public as $$
declare p productions; ag agencies; nxt int; today date := current_date;
  names text[] := array['Planejamento estratégico','Produção de cards e gravações','Edição de vídeos','Revisão e entrega','Aprovação do cliente'];
begin
  select * into p from productions where id = p_production and agency_id = my_agency();
  if not found then raise exception 'Produção não encontrada'; end if;
  if p.current_stage > 4 then raise exception 'Use a aprovação para concluir esta etapa'; end if;
  if not can_edit_stage(p.id, p.current_stage) then raise exception 'Sem permissão para concluir esta etapa'; end if;
  select * into ag from agencies where id = p.agency_id;

  update production_stages set status = 'concluida', completed_on = today
   where production_id = p.id and stage = p.current_stage;

  nxt := p.current_stage + 1;
  update production_stages
     set status = 'andamento', started_on = today, completed_on = null,
         due_on = add_business_days(today, ag.stage_days[nxt], ag.holidays)
   where production_id = p.id and stage = nxt;

  update productions set current_stage = nxt,
    approval_status = case when nxt = 5 then 'pendente'::approval_status else approval_status end
   where id = p.id;

  perform log_activity(p.client_id, 'Etapa concluída', names[p.current_stage] || ' · ' || to_char(p.month,'MM/YYYY'), 'production', p.id);
  if nxt = 5 then
    perform log_activity(p.client_id, 'Enviado para aprovação', to_char(p.month,'MM/YYYY'), 'production', p.id);
  end if;
end $$;

-- Aprovação do conteúdo do mês (cliente, social ou gestão)
create or replace function public.review_production(p_production uuid, p_approved boolean, p_comment text)
returns void language plpgsql security definer set search_path = public as $$
declare p productions; ag agencies; today date := current_date;
begin
  select * into p from productions where id = p_production and agency_id = my_agency();
  if not found or p.current_stage <> 5 then raise exception 'Produção não está aguardando aprovação'; end if;
  if not (can_edit_stage(p.id, 5) or (my_role() = 'cliente' and my_client() = p.client_id)) then
    raise exception 'Sem permissão para aprovar';
  end if;
  select * into ag from agencies where id = p.agency_id;

  if p_approved then
    update production_stages set status = 'concluida', completed_on = today where production_id = p.id and stage = 5;
    update productions set current_stage = 6, approval_status = 'aprovado', approval_comment = p_comment,
      approved_at = now(), approved_by = auth.uid() where id = p.id;
    perform log_activity(p.client_id, 'Conteúdo aprovado', coalesce(p_comment,''), 'production', p.id);
  else
    update production_stages set status = 'ajustes' where production_id = p.id and stage = 5;
    update production_stages set status = 'andamento', started_on = today, completed_on = null,
      due_on = add_business_days(today, ag.stage_days[4], ag.holidays)
      where production_id = p.id and stage = 4;
    update productions set current_stage = 4, approval_status = 'ajustes', approval_comment = p_comment where id = p.id;
    insert into corrections(agency_id, client_id, production_id, description, origin, assignee_id, requested_by, due_date)
    values (p.agency_id, p.client_id, p.id, coalesce(nullif(p_comment,''),'Ajustes solicitados na aprovação'),
      case when my_role() = 'cliente' then 'cliente'::correction_origin else 'interna'::correction_origin end,
      p.social_id, auth.uid(), add_business_days(today, 1, ag.holidays));
    perform log_activity(p.client_id, 'Ajustes solicitados', coalesce(p_comment,''), 'production', p.id);
  end if;
end $$;

-- Aprovação de uma demanda avulsa pelo cliente
create or replace function public.review_demand(p_demand uuid, p_approved boolean, p_comment text)
returns void language plpgsql security definer set search_path = public as $$
declare d demands;
begin
  select * into d from demands where id = p_demand and agency_id = my_agency();
  if not found or d.status <> 'aprovacao' then raise exception 'Demanda não está aguardando aprovação'; end if;
  if not (is_staff() or (my_role() = 'cliente' and my_client() = d.client_id)) then raise exception 'Sem permissão'; end if;
  if p_approved then
    update demands set status = 'concluida', completed_on = current_date, updated_at = now() where id = d.id;
    perform log_activity(d.client_id, 'Demanda aprovada', d.title, 'demand', d.id);
  else
    update demands set status = 'correcao', updated_at = now() where id = d.id;
    insert into corrections(agency_id, client_id, demand_id, description, origin, assignee_id, requested_by, due_date)
    values (d.agency_id, d.client_id, d.id, coalesce(nullif(p_comment,''),'Ajustes solicitados'),
      case when my_role() = 'cliente' then 'cliente'::correction_origin else 'interna'::correction_origin end,
      d.assignee_id, auth.uid(), current_date + 1);
    perform log_activity(d.client_id, 'Ajustes solicitados', d.title || ': ' || coalesce(p_comment,''), 'demand', d.id);
  end if;
end $$;

-- =====================================================================
-- Histórico automático (triggers)
-- =====================================================================
create or replace function public.trg_demand_log() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform log_activity(new.client_id, 'Demanda solicitada', new.title, 'demand', new.id);
  elsif new.status is distinct from old.status then
    if new.status = 'concluida' then
      new.completed_on := coalesce(new.completed_on, current_date);
      perform log_activity(new.client_id, 'Entrega realizada', new.title, 'demand', new.id);
    else
      perform log_activity(new.client_id, 'Status alterado', new.title || ' → ' || new.status::text, 'demand', new.id);
    end if;
  elsif new.assignee_id is distinct from old.assignee_id then
    perform log_activity(new.client_id, 'Responsável alterado', new.title || ' → ' || coalesce((select full_name from profiles where id = new.assignee_id),'sem responsável'), 'demand', new.id);
  end if;
  if tg_op = 'UPDATE' then
    new.updated_at := now();
    if new.status <> 'concluida' then new.completed_on := null; end if;
  end if;
  return new;
end $$;
create trigger demands_log before insert or update on public.demands
for each row execute function public.trg_demand_log();

create or replace function public.trg_correction_log() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform log_activity(new.client_id, 'Correção solicitada', new.description, 'correction', new.id);
  elsif new.status is distinct from old.status then
    if new.status = 'resolvida' then new.resolved_at := now(); else new.resolved_at := null; end if;
    perform log_activity(new.client_id, case when new.status = 'resolvida' then 'Correção resolvida' else 'Correção atualizada' end, new.description, 'correction', new.id);
  end if;
  return new;
end $$;
create trigger corrections_log before insert or update on public.corrections
for each row execute function public.trg_correction_log();

create or replace function public.trg_file_log() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform log_activity(new.client_id, 'Arquivo enviado', new.name || ' · ' || new.folder, 'file', new.id);
  return new;
end $$;
create trigger files_log after insert on public.client_files
for each row execute function public.trg_file_log();

create or replace function public.trg_client_log() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into activity_log(agency_id, client_id, actor_id, action, details, entity, entity_id)
    values (new.agency_id, new.id, auth.uid(), 'Cliente cadastrado', new.company_name, 'client', new.id);
  else
    new.updated_at := now();
    insert into activity_log(agency_id, client_id, actor_id, action, details, entity, entity_id)
    values (new.agency_id, new.id, auth.uid(), 'Cadastro alterado', new.company_name, 'client', new.id);
  end if;
  return new;
end $$;
create trigger clients_log_ins after insert on public.clients for each row execute function public.trg_client_log();
create trigger clients_log_upd before update on public.clients for each row execute function public.trg_client_log();

-- Preenche agency_id automaticamente
create or replace function public.trg_set_agency() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.agency_id is null then new.agency_id := my_agency(); end if;
  return new;
end $$;
do $$ declare t text; begin
  foreach t in array array['clients','client_private','demands','demand_comments','corrections','client_files','goals','events','invites'] loop
    -- NOT NULL é verificado depois dos triggers BEFORE, então o valor é preenchido a tempo
    execute format('create trigger %I before insert on public.%I for each row execute function public.trg_set_agency()', t || '_agency', t);
  end loop;
end $$;

-- =====================================================================
-- RLS
-- =====================================================================
alter table public.agencies enable row level security;
alter table public.profiles enable row level security;
alter table public.invites enable row level security;
alter table public.clients enable row level security;
alter table public.client_private enable row level security;
alter table public.productions enable row level security;
alter table public.production_stages enable row level security;
alter table public.demands enable row level security;
alter table public.demand_comments enable row level security;
alter table public.corrections enable row level security;
alter table public.client_files enable row level security;
alter table public.goals enable row level security;
alter table public.events enable row level security;
alter table public.activity_log enable row level security;

-- Agência
create policy agency_read on public.agencies for select using (id = my_agency());
create policy agency_update on public.agencies for update using (id = my_agency() and my_role() = 'ceo');

-- Perfis: equipe vê a agência; cliente vê a si e à equipe interna
create policy profiles_read on public.profiles for select using (
  agency_id = my_agency() and (is_staff() or id = auth.uid() or role <> 'cliente'));
create policy profiles_update_self on public.profiles for update using (id = auth.uid())
  with check (id = auth.uid() and role = my_role() and agency_id = my_agency() and active);
create policy profiles_manage on public.profiles for update using (agency_id = my_agency() and is_manager())
  with check (agency_id = my_agency() and (my_role() = 'ceo' or role <> 'ceo'));

-- Convites
create policy invites_manage on public.invites for all using (agency_id = my_agency() and is_manager())
  with check (agency_id = my_agency() and is_manager() and (my_role() = 'ceo' or role <> 'ceo'));

-- Clientes
-- (expressão inline: can_see_client() não enxerga a linha recém-inserida no RETURNING)
create policy clients_read on public.clients for select using (
  agency_id = my_agency() and (
    is_manager()
    or (my_role() = 'cliente' and my_client() = id)
    or (my_role() = 'social' and social_media_id = auth.uid())
    or can_see_client(id)
  ));
create policy clients_insert on public.clients for insert with check (agency_id = my_agency() and is_manager());
create policy clients_update on public.clients for update using (
  agency_id = my_agency() and (is_manager() or (my_role() = 'social' and social_media_id = auth.uid())));
create policy clients_delete on public.clients for delete using (agency_id = my_agency() and is_manager());

create policy client_private_manage on public.client_private for all
  using (agency_id = my_agency() and is_manager()) with check (agency_id = my_agency() and is_manager());

-- Produções
create policy productions_read on public.productions for select using (can_see_production(id));
create policy productions_update on public.productions for update using (
  agency_id = my_agency() and (is_manager() or social_id = auth.uid()));
create policy productions_delete on public.productions for delete using (agency_id = my_agency() and is_manager());

create policy stages_read on public.production_stages for select using (can_see_production(production_id));
create policy stages_update on public.production_stages for update using (can_edit_stage(production_id, stage))
  with check (can_edit_stage(production_id, stage));

-- Demandas
create policy demands_read on public.demands for select using (
  agency_id = my_agency() and (
    is_manager() or assignee_id = auth.uid() or created_by = auth.uid()
    or (my_role() = 'social' and exists (select 1 from clients c where c.id = client_id and c.social_media_id = auth.uid()))
    or (my_role() = 'cliente' and client_id = my_client())
  ));
create policy demands_insert on public.demands for insert with check (
  agency_id = my_agency() and is_staff() and can_see_client(client_id));
create policy demands_update on public.demands for update using (
  agency_id = my_agency() and is_staff() and (
    is_manager() or assignee_id = auth.uid() or created_by = auth.uid()
    or exists (select 1 from clients c where c.id = client_id and c.social_media_id = auth.uid())
  ));
create policy demands_delete on public.demands for delete using (
  agency_id = my_agency() and (is_manager() or created_by = auth.uid()));

create policy comments_read on public.demand_comments for select using (
  exists (select 1 from demands d where d.id = demand_id));   -- herda a RLS de demands
create policy comments_insert on public.demand_comments for insert with check (
  author_id = auth.uid() and exists (select 1 from demands d where d.id = demand_id));

-- Correções
create policy corrections_read on public.corrections for select using (
  agency_id = my_agency() and (
    is_manager() or assignee_id = auth.uid() or requested_by = auth.uid()
    or (my_role() = 'social' and exists (select 1 from clients c where c.id = client_id and c.social_media_id = auth.uid()))
    or (my_role() = 'cliente' and client_id = my_client())
  ));
create policy corrections_insert on public.corrections for insert with check (
  agency_id = my_agency() and is_staff() and can_see_client(client_id));
create policy corrections_update on public.corrections for update using (
  agency_id = my_agency() and is_staff() and (
    is_manager() or assignee_id = auth.uid() or requested_by = auth.uid()
    or exists (select 1 from clients c where c.id = client_id and c.social_media_id = auth.uid())
  ));
create policy corrections_delete on public.corrections for delete using (agency_id = my_agency() and is_manager());

-- Arquivos
create policy files_read on public.client_files for select using (can_see_client(client_id));
create policy files_insert on public.client_files for insert with check (
  agency_id = my_agency() and is_staff() and can_see_client(client_id) and uploaded_by = auth.uid());
create policy files_delete on public.client_files for delete using (
  agency_id = my_agency() and (is_manager() or uploaded_by = auth.uid()));

-- Metas
create policy goals_read on public.goals for select using (agency_id = my_agency() and is_staff());
create policy goals_manage on public.goals for all using (agency_id = my_agency() and is_manager())
  with check (agency_id = my_agency() and is_manager());

-- Calendário
create policy events_read on public.events for select using (
  agency_id = my_agency() and (is_staff() or client_id = my_client()));
create policy events_write on public.events for insert with check (agency_id = my_agency() and is_staff());
create policy events_update on public.events for update using (agency_id = my_agency() and is_staff());
create policy events_delete on public.events for delete using (agency_id = my_agency() and (is_manager() or owner_id = auth.uid()));

-- Histórico (escrita só via triggers/funções)
create policy activity_read on public.activity_log for select using (
  agency_id = my_agency() and (is_manager() or (client_id is not null and can_see_client(client_id))));

-- =====================================================================
-- Armazenamento: bucket privado, caminho {agency}/{client}/{arquivo}
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit)
values ('client-files', 'client-files', false, 524288000)
on conflict (id) do nothing;

create policy "voga files read" on storage.objects for select using (
  bucket_id = 'client-files'
  and (storage.foldername(name))[1] = my_agency()::text
  and can_see_client(((storage.foldername(name))[2])::uuid));

create policy "voga files upload" on storage.objects for insert with check (
  bucket_id = 'client-files'
  and is_staff()
  and (storage.foldername(name))[1] = my_agency()::text
  and can_see_client(((storage.foldername(name))[2])::uuid));

create policy "voga files delete" on storage.objects for delete using (
  bucket_id = 'client-files'
  and (storage.foldername(name))[1] = my_agency()::text
  and (is_manager() or owner = auth.uid()));
