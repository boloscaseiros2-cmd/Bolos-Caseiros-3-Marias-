-- 002 — Avaliações: só quem tem conta e está logado pode avaliar.
-- Uma avaliação por cliente (pode editar ou excluir a própria).
-- Depende de marcar_atualizacao() do 001. A exigência de pedido
-- finalizado entra no 003 (a tabela de pedidos nasce lá).
-- Rode no Supabase: SQL Editor > New query > Run. Não apaga nada.
create table if not exists public.avaliacoes (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null unique references auth.users(id) on delete cascade,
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
grant select on public.avaliacoes to authenticated;
grant insert (usuario_id, nome, nota, comentario) on public.avaliacoes to authenticated;
grant update (nome, nota, comentario) on public.avaliacoes to authenticated;
grant delete on public.avaliacoes to authenticated;

-- Todo mundo lê as avaliações; escrever, só o dono da conta, e só a própria.
drop policy if exists avaliacoes_ler on public.avaliacoes;
create policy avaliacoes_ler on public.avaliacoes for select to anon, authenticated using (true);

drop policy if exists avaliacoes_criar on public.avaliacoes;
create policy avaliacoes_criar on public.avaliacoes for insert to authenticated
  with check ((select auth.uid()) = usuario_id);

drop policy if exists avaliacoes_editar on public.avaliacoes;
create policy avaliacoes_editar on public.avaliacoes for update to authenticated
  using ((select auth.uid()) = usuario_id) with check ((select auth.uid()) = usuario_id);

drop policy if exists avaliacoes_excluir on public.avaliacoes;
create policy avaliacoes_excluir on public.avaliacoes for delete to authenticated
  using ((select auth.uid()) = usuario_id);

drop trigger if exists avaliacoes_atualizado on public.avaliacoes;
create trigger avaliacoes_atualizado before update on public.avaliacoes
  for each row execute function public.marcar_atualizacao();

-- Verificação
select relrowsecurity from pg_class where oid = 'public.avaliacoes'::regclass;
select policyname, cmd from pg_policies where tablename = 'avaliacoes';
