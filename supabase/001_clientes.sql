-- 001 — Clientes da loja: cadastro só com nome, telefone e senha.
-- Sem e-mail, sem SMS, sem código de verificação (pedido do Gustavo).
-- O telefone (celular brasileiro, 11 dígitos com DDD) é único: um
-- número, uma conta. A senha NUNCA fica em texto puro: a coluna
-- senha_hash guarda só o hash scrypt feito pelo servidor.
-- Quem lê/escreve é SOMENTE o servidor do site (service_role, rotas
-- /api/conta/*): RLS ligado e nenhuma policy para anon/authenticated,
-- então ninguém acessa a tabela pelo navegador.
-- Rode no Supabase: SQL Editor > New query > Run. Não apaga nada e
-- pode rodar de novo (idempotente). Rode os arquivos em ordem.
create table if not exists public.clientes (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (char_length(nome) between 2 and 120),
  telefone text not null unique check (telefone ~ '^[0-9]{11}$'),
  senha_hash text not null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.clientes enable row level security;
revoke all on public.clientes from anon, authenticated;
grant all on public.clientes to service_role;

-- Carimbo de atualização (usado também por avaliações e pedidos)
create or replace function public.marcar_atualizacao() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;
revoke execute on function public.marcar_atualizacao() from public, anon, authenticated;

drop trigger if exists clientes_atualizado on public.clientes;
create trigger clientes_atualizado before update on public.clientes
  for each row execute function public.marcar_atualizacao();

-- Verificação
select relrowsecurity from pg_class where oid = 'public.clientes'::regclass;
