-- 001 — Perfis de cliente + nome de usuário único.
-- Rode no Supabase: SQL Editor > New query > Run. Não apaga nada e pode
-- rodar de novo (idempotente). Rode os arquivos desta pasta em ordem.
create table if not exists public.perfis (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null default '',
  telefone text not null default '',
  usuario text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.perfis add column if not exists usuario text not null default '';

-- Nome de usuário único (sem diferenciar maiúsculas/minúsculas)
create unique index if not exists perfis_usuario_unico
  on public.perfis (lower(usuario)) where usuario <> '';

alter table public.perfis enable row level security;
revoke all on public.perfis from anon, authenticated;
grant select on public.perfis to authenticated;
grant update (nome, telefone) on public.perfis to authenticated;

drop policy if exists perfis_ler on public.perfis;
create policy perfis_ler on public.perfis for select to authenticated using ((select auth.uid()) = id);

drop policy if exists perfis_editar on public.perfis;
create policy perfis_editar on public.perfis for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- Perfil nasce junto da conta, já com o nome de usuário do cadastro
create or replace function public.criar_perfil() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.perfis (id, nome, telefone, usuario)
  values (new.id,
    coalesce(new.raw_user_meta_data->>'nome',''),
    coalesce(new.raw_user_meta_data->>'telefone',''),
    coalesce(new.raw_user_meta_data->>'usuario',''))
  on conflict (id) do nothing;
  return new;
end $$;
revoke execute on function public.criar_perfil() from public, anon, authenticated;

drop trigger if exists ao_criar_usuario on auth.users;
create trigger ao_criar_usuario after insert on auth.users for each row execute function public.criar_perfil();

-- Checagem de disponibilidade sem expor a tabela de perfis
create or replace function public.usuario_disponivel(p_usuario text) returns boolean
language sql security definer set search_path = '' stable as $$
  select not exists (
    select 1 from public.perfis where lower(usuario) = lower(trim(p_usuario))
  );
$$;
revoke execute on function public.usuario_disponivel(text) from public;
grant execute on function public.usuario_disponivel(text) to anon, authenticated;

-- Carimbo de atualização (usado também por avaliações e pedidos)
create or replace function public.marcar_atualizacao() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;

drop trigger if exists perfis_atualizado on public.perfis;
create trigger perfis_atualizado before update on public.perfis for each row execute function public.marcar_atualizacao();

insert into public.perfis (id) select id from auth.users on conflict (id) do nothing;

-- Verificação
select relrowsecurity from pg_class where oid = 'public.perfis'::regclass;
select policyname, cmd from pg_policies where tablename = 'perfis';
