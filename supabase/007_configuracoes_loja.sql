-- 007 — Configurações da loja editáveis por dentro da própria loja
-- (fase A do modo de edição inline, sem painel): horário de
-- abertura/fechamento, dias da semana, loja forçada aberta/fechada
-- ou automática e recado de loja fechada. Linha única (id = 1),
-- lida e escrita SOMENTE pelo servidor do site (service_role, rotas
-- /api/loja/status e /api/admin/loja): RLS ligado e nenhuma policy
-- para anon/authenticated, então ninguém acessa pelo navegador.
-- Quem pode editar é o telefone listado em ADMIN_TELEFONES
-- (variável de ambiente do servidor), logado com telefone + senha.
-- Antes deste SQL (ou sem ele), o site usa o horário da config do
-- código (src/config/loja.ts) e funciona como sempre.
-- Rode no Supabase: SQL Editor > New query > Run. Não apaga nada e
-- pode rodar de novo (idempotente). Rode os arquivos em ordem.
create table if not exists public.configuracoes_loja (
  id int primary key check (id = 1),
  abertura text not null default '09:00'
    check (abertura ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  fechamento text not null default '19:00'
    check (fechamento ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  dias_semana int[] not null default array[1, 2, 3]
    check (dias_semana <@ array[0, 1, 2, 3, 4, 5, 6]),
  -- null = automática pelo horário; true = forçada aberta;
  -- false = forçada fechada.
  forcar_aberta boolean,
  mensagem_fechada text not null default ''
    check (char_length(mensagem_fechada) <= 200),
  atualizado_em timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (abertura <> fechamento)
);

alter table public.configuracoes_loja enable row level security;
revoke all on public.configuracoes_loja from public, anon, authenticated;
grant all on public.configuracoes_loja to service_role;

-- Linha inicial igual ao horário atual da loja (segunda a quarta,
-- 09:00–19:00, forçada aberta temporariamente para testes, mesmo
-- recado da config do código). Se a linha já existir (edição já
-- feita), nada é sobrescrito.
insert into public.configuracoes_loja
  (id, abertura, fechamento, dias_semana, forcar_aberta, mensagem_fechada)
values
  (1, '09:00', '19:00', array[1, 2, 3], true,
   'No período de fim de ano, quinta a domingo estamos fechados.')
on conflict (id) do nothing;

-- Carimbo de atualização (mesma função dos outros arquivos; ela
-- mexe em updated_at, e o servidor grava atualizado_em ao salvar).
-- Criada aqui também para este arquivo rodar sozinho, se preciso.
create or replace function public.marcar_atualizacao() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;
revoke execute on function public.marcar_atualizacao() from public, anon, authenticated;

drop trigger if exists configuracoes_loja_atualizado on public.configuracoes_loja;
create trigger configuracoes_loja_atualizado before update on public.configuracoes_loja
  for each row execute function public.marcar_atualizacao();

-- Verificação
select id, abertura, fechamento, dias_semana, forcar_aberta
  from public.configuracoes_loja;
