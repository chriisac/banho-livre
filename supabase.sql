-- Execute este arquivo no SQL Editor do seu projeto Supabase.
create table if not exists public.showers (
  id bigint primary key,
  name text not null,
  occupied boolean not null default false,
  updated_at timestamptz not null default now()
);

insert into public.showers (id, name, occupied)
values
  (1, 'Suíte 1', false),
  (2, 'Suíte 2', false),
  (3, 'Suíte 3', false),
  (4, 'Suíte 4', false)
on conflict (id) do nothing;

alter table public.showers enable row level security;

-- Acesso público para este painel temporário, sem login.
-- Qualquer pessoa com o link poderá visualizar e alterar os estados.
grant select, update on public.showers to anon;

drop policy if exists "Public can read shower status" on public.showers;
create policy "Public can read shower status"
on public.showers for select
to anon
using (true);

drop policy if exists "Public can update shower status" on public.showers;
create policy "Public can update shower status"
on public.showers for update
to anon
using (true)
with check (true);

-- Habilita atualizações em tempo real para a tabela.
do $$
begin
  alter publication supabase_realtime add table public.showers;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;
