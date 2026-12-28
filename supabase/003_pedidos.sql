-- 003 — Pedidos do cliente + avaliação só após pedido FINALIZADO.
-- Todo pedido enviado pelo site (cliente logado ou visitante) é
-- registrado pela rota do servidor (/api/pedido, service_role, com preço
-- recalculado do catálogo) e nasce 'em_analise'. Nesta base não há
-- painel: a loja acompanha e muda o status direto no Supabase
-- (Table Editor > pedidos) e confirma com o cliente pelo WhatsApp:
-- em_analise -> aprovado/negado -> preparando -> entregue -> finalizado
-- (avaliação libera em 'finalizado'), ou cancelado/reembolsado.
-- Comprovante do Pix vai para bucket PRIVADO 'comprovantes'.
-- Rode no Supabase: SQL Editor > New query > Run. Não apaga nada.
create table if not exists public.pedidos (
  id uuid primary key default gen_random_uuid(),
  -- Pedido de visitante não tem conta: usuario_id pode ser nulo.
  usuario_id uuid references auth.users(id) on delete set null,
  codigo text,
  nome text,
  telefone text,
  endereco text,
  observacoes text,
  modo_entrega text,
  forma_pagamento text
    check (forma_pagamento is null or forma_pagamento in ('pix','cartao','dinheiro')),
  pagamento_detalhe text,
  cupom_codigo text,
  desconto numeric(10,2) not null default 0,
  subtotal numeric(10,2) not null default 0,
  taxa_entrega numeric(10,2) not null default 0,
  itens jsonb not null default '[]'::jsonb,
  total numeric(10,2) not null default 0 check (total >= 0),
  status text not null default 'em_analise'
    check (status in ('em_analise','aprovado','negado','preparando',
                      'entregue','finalizado','cancelado','reembolsado')),
  comprovante_path text,
  criado_em timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Colunas para quem já tinha uma tabela pedidos mais simples.
alter table public.pedidos add column if not exists codigo text;
alter table public.pedidos add column if not exists nome text;
alter table public.pedidos add column if not exists telefone text;
alter table public.pedidos add column if not exists endereco text;
alter table public.pedidos add column if not exists observacoes text;
alter table public.pedidos add column if not exists modo_entrega text;
alter table public.pedidos add column if not exists forma_pagamento text;
alter table public.pedidos add column if not exists pagamento_detalhe text;
alter table public.pedidos add column if not exists cupom_codigo text;
alter table public.pedidos add column if not exists desconto numeric(10,2) not null default 0;
alter table public.pedidos add column if not exists subtotal numeric(10,2) not null default 0;
alter table public.pedidos add column if not exists taxa_entrega numeric(10,2) not null default 0;
alter table public.pedidos add column if not exists comprovante_path text;
alter table public.pedidos add column if not exists criado_em timestamptz not null default now();
alter table public.pedidos alter column usuario_id drop not null;
alter table public.pedidos alter column status set default 'em_analise';

-- ID curto e legível do pedido (ex.: PED-AB12CD, prefixo da config):
-- vai na mensagem do WhatsApp e a loja acha o pedido por ele.
create unique index if not exists pedidos_codigo_idx
  on public.pedidos (codigo) where codigo is not null;

-- RLS: cliente logado só lê os próprios pedidos. Inserção e mudança de
-- status: só a service_role (rota /api/pedido) ou a loja no Supabase.
-- Ninguém insere direto pelo navegador.
alter table public.pedidos enable row level security;
revoke all on public.pedidos from anon, authenticated;
grant select on public.pedidos to authenticated;
drop policy if exists pedidos_criar on public.pedidos;
drop policy if exists pedidos_ler on public.pedidos;
create policy pedidos_ler on public.pedidos for select to authenticated
  using ((select auth.uid()) = usuario_id);
grant all on public.pedidos to service_role;

drop trigger if exists pedidos_atualizado on public.pedidos;
create trigger pedidos_atualizado before update on public.pedidos
  for each row execute function public.marcar_atualizacao();

-- Avaliação: criar/editar só com pelo menos um pedido finalizado na conta.
drop policy if exists avaliacoes_criar on public.avaliacoes;
create policy avaliacoes_criar on public.avaliacoes for insert to authenticated
  with check (
    (select auth.uid()) = usuario_id
    and exists (
      select 1 from public.pedidos p
      where p.usuario_id = (select auth.uid()) and p.status = 'finalizado'
    )
  );

drop policy if exists avaliacoes_editar on public.avaliacoes;
create policy avaliacoes_editar on public.avaliacoes for update to authenticated
  using ((select auth.uid()) = usuario_id)
  with check (
    (select auth.uid()) = usuario_id
    and exists (
      select 1 from public.pedidos p
      where p.usuario_id = (select auth.uid()) and p.status = 'finalizado'
    )
  );

-- Comprovantes do Pix: bucket PRIVADO, sem leitura pública e sem policy
-- para anon/authenticated. Upload só pelo servidor; a loja abre o
-- arquivo no Supabase (Storage > comprovantes) quando precisar conferir.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('comprovantes', 'comprovantes', false, 5242880,
        array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do update
  set public = false,
      file_size_limit = 5242880,
      allowed_mime_types = array['image/jpeg','image/png','image/webp','application/pdf'];

-- Verificação
select status, count(*) from public.pedidos group by status order by status;
select policyname, cmd from pg_policies
 where tablename in ('pedidos','avaliacoes') order by tablename, policyname;
