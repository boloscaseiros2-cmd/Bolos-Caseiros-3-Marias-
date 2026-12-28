-- 002 — Avaliações: só quem tem conta (nome+telefone+senha) pode
-- avaliar, e só depois do primeiro pedido finalizado — quem confere
-- é o servidor (/api/avaliacao), não o navegador.
-- Uma avaliação por cliente (pode editar ou excluir a própria).
-- Depende de clientes e marcar_atualizacao() do 001.
-- Rode no Supabase: SQL Editor > New query > Run. Não apaga nada.
create table if not exists public.avaliacoes (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null unique references public.clientes(id) on delete cascade,
  nome text not null default '',
  nota int not null check (nota between 1 and 5),
  comentario text not null default '' check (char_length(comentario) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.avaliacoes enable row level security;
revoke all on public.avaliacoes from anon, authenticated;
-- Visitante lê só as colunas públicas, sem usuario_id.
grant select (id, nome, nota, comentario, created_at) on public.avaliacoes to anon;
grant all on public.avaliacoes to service_role;

-- Leitura pública das avaliações (só colunas públicas, acima).
-- Escrever/editar/excluir: só o servidor, com a sessão do cliente.
drop policy if exists avaliacoes_criar on public.avaliacoes;
drop policy if exists avaliacoes_editar on public.avaliacoes;
drop policy if exists avaliacoes_excluir on public.avaliacoes;

drop trigger if exists avaliacoes_atualizado on public.avaliacoes;
create trigger avaliacoes_atualizado before update on public.avaliacoes
  for each row execute function public.marcar_atualizacao();

-- Verificação
select relrowsecurity from pg_class where oid = 'public.avaliacoes'::regclass;
select policyname, cmd from pg_policies where tablename = 'avaliacoes';
