-- 007 — "Avisar quando abrir": cliente com a loja fechada deixa nome + número
-- e o retrato do carrinho que ele queria (itens, complementos,
-- observações e total dos itens), para a loja chamar quando abrir.
-- NÃO é pedido de verdade: nada é cobrado nem entra em pedidos.
-- Rode no Supabase: SQL Editor > New query > Run. Não apaga nada e
-- pode rodar de novo sem problema.
create table if not exists public.avisar_quando_abrir (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (char_length(nome) between 2 and 120),
  telefone text not null check (telefone ~ '^[0-9]{11}$'),
  itens jsonb not null default '[]'::jsonb,
  total numeric(10,2) not null default 0 check (total >= 0),
  contatado boolean not null default false,
  criado_em timestamptz not null default now()
);

create index if not exists avisar_quando_abrir_criado_idx
  on public.avisar_quando_abrir (criado_em desc);

alter table public.avisar_quando_abrir enable row level security;
-- Ninguém lê nem escreve direto: visitante só insere pela rota do
-- servidor (/api/aviso-abertura, service_role, com validação e limite
-- de taxa). A loja lê os registros direto no Supabase (Table Editor >
-- avisar_quando_abrir), chama a pessoa e marca contatado = true.
-- Não há envio automático nesta base.
-- Sem policy para anon/authenticated, o número de ninguém fica exposto.
revoke all on public.avisar_quando_abrir from anon, authenticated;
grant all on public.avisar_quando_abrir to service_role;

select nome, telefone, total, contatado, criado_em
from public.avisar_quando_abrir order by criado_em desc limit 20;
