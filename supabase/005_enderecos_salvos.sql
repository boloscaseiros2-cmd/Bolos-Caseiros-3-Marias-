-- 005 — Endereços salvos de cada cliente com conta (e-mail ou número).
-- Rode no Supabase: SQL Editor > New query > Run. Não apaga nada e pode
-- rodar de novo (idempotente).
--
-- O site funciona ANTES deste SQL: sem esta tabela, o checkout continua
-- normal para visitante e logado, e o cliente logado ainda vê os
-- endereços usados nos pedidos anteriores da própria conta. Depois de
-- rodar, todo endereço de entrega usado num pedido logado fica guardado
-- aqui e aparece para escolher no próximo checkout; em "Meus pedidos"
-- o cliente também pode adicionar e remover endereços.
--
-- Privacidade: RLS ligado e políticas por dono — cada cliente só lê,
-- cria, edita e apaga os PRÓPRIOS endereços. Visitante (anon) não tem
-- acesso nenhum à tabela.

create table if not exists public.enderecos_clientes (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references auth.users(id) on delete cascade,
  rotulo text not null default '' check (char_length(rotulo) <= 60),
  rua text not null default '' check (char_length(rua) <= 500),
  numero text not null default '' check (char_length(numero) <= 20),
  complemento text not null default '' check (char_length(complemento) <= 200),
  bairro text not null default '' check (char_length(bairro) <= 120),
  cidade text not null default '' check (char_length(cidade) <= 120),
  referencia text not null default '' check (char_length(referencia) <= 250),
  texto text not null check (char_length(texto) between 5 and 600),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (usuario_id, texto)
);

create index if not exists enderecos_clientes_usuario_idx
  on public.enderecos_clientes (usuario_id, atualizado_em desc);

alter table public.enderecos_clientes enable row level security;
revoke all on public.enderecos_clientes from anon, authenticated;
grant select, delete on public.enderecos_clientes to authenticated;
grant insert (usuario_id, rotulo, rua, numero, complemento, bairro, cidade, referencia, texto)
  on public.enderecos_clientes to authenticated;
grant update (rotulo, rua, numero, complemento, bairro, cidade, referencia, texto)
  on public.enderecos_clientes to authenticated;
grant all on public.enderecos_clientes to service_role;

drop policy if exists enderecos_ler on public.enderecos_clientes;
create policy enderecos_ler on public.enderecos_clientes for select to authenticated
  using ((select auth.uid()) = usuario_id);

drop policy if exists enderecos_criar on public.enderecos_clientes;
create policy enderecos_criar on public.enderecos_clientes for insert to authenticated
  with check ((select auth.uid()) = usuario_id);

drop policy if exists enderecos_editar on public.enderecos_clientes;
create policy enderecos_editar on public.enderecos_clientes for update to authenticated
  using ((select auth.uid()) = usuario_id)
  with check ((select auth.uid()) = usuario_id);

drop policy if exists enderecos_apagar on public.enderecos_clientes;
create policy enderecos_apagar on public.enderecos_clientes for delete to authenticated
  using ((select auth.uid()) = usuario_id);

-- Aproveita os endereços de entrega já usados em pedidos de clientes
-- logados: eles já nascem salvos, sem duplicar.
insert into public.enderecos_clientes (usuario_id, texto)
select distinct on (p.usuario_id, p.endereco) p.usuario_id, p.endereco
  from public.pedidos p
 where p.usuario_id is not null
   and p.modo_entrega = 'entrega'
   and p.endereco is not null
   and char_length(p.endereco) between 5 and 600
 order by p.usuario_id, p.endereco, p.criado_em desc
on conflict (usuario_id, texto) do nothing;

-- Verificação (rode separado, se quiser conferir):
-- select relrowsecurity from pg_class where oid = 'public.enderecos_clientes'::regclass;
-- select policyname, cmd from pg_policies where tablename = 'enderecos_clientes';
