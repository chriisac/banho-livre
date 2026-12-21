-- BANHO LIVRE v2: execute uma única vez no SQL Editor do Supabase.
-- Mantém a tabela showers e os quatro banheiros existentes.

create table if not exists public.waiting_queue (
  ticket_id uuid primary key,
  client_id uuid not null,
  avatar_color smallint not null check (avatar_color between 1 and 3),
  created_at timestamptz not null default now()
);

create unique index if not exists waiting_queue_one_ticket_per_device
  on public.waiting_queue (client_id);

alter table public.waiting_queue enable row level security;
grant select on public.waiting_queue to anon;
drop policy if exists "Public can read waiting queue" on public.waiting_queue;
create policy "Public can read waiting queue"
  on public.waiting_queue for select to anon using (true);

-- Entrar na fila: um único ticket ativo por navegador/celular.
create or replace function public.join_waiting_queue(p_client_id uuid, p_ticket_id uuid, p_avatar_color smallint)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_avatar_color not between 1 and 3 then
    raise exception 'Avatar inválido';
  end if;
  insert into public.waiting_queue (ticket_id, client_id, avatar_color)
  values (p_ticket_id, p_client_id, p_avatar_color)
  on conflict (client_id) do nothing;
end;
$$;

create or replace function public.leave_waiting_queue(p_client_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.waiting_queue where client_id = p_client_id;
$$;

-- Inicia o banho somente se a suíte ainda estiver livre e remove este celular da fila.
create or replace function public.start_shower(p_shower_id bigint, p_client_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare changed integer;
begin
  update public.showers
     set occupied = true, updated_at = now()
   where id = p_shower_id and occupied = false;
  get diagnostics changed = row_count;
  if changed = 0 then return false; end if;
  delete from public.waiting_queue where client_id = p_client_id;
  return true;
end;
$$;

create or replace function public.release_shower(p_shower_id bigint)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare changed integer;
begin
  update public.showers
     set occupied = false, updated_at = now()
   where id = p_shower_id and occupied = true;
  get diagnostics changed = row_count;
  return changed > 0;
end;
$$;

grant execute on function public.join_waiting_queue(uuid, uuid, smallint) to anon;
grant execute on function public.leave_waiting_queue(uuid) to anon;
grant execute on function public.start_shower(bigint, uuid) to anon;
grant execute on function public.release_shower(bigint) to anon;

do $$
begin
  alter publication supabase_realtime add table public.waiting_queue;
exception when duplicate_object then null; when undefined_object then null;
end $$;
