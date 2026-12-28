-- 012 — Selo e promoção pelo login especial: no Editar de cada
-- produto, a dona escolhe o selo ("Mais vendido" / "Novo" / nenhum)
-- e pode informar o preço antigo da promoção (o card mostra o antigo
-- riscado, o preço atual e o desconto). O preço de venda continua
-- sendo a coluna preco; preco_antigo é só exibição.
-- Rode no Supabase: SQL Editor > New query > Run. Não apaga nada e
-- pode rodar de novo (idempotente). Rode os arquivos em ordem.
alter table public.produtos
  add column if not exists selo text not null default '';
alter table public.produtos
  add column if not exists preco_antigo numeric(10,2);

alter table public.produtos drop constraint if exists produtos_selo_check;
alter table public.produtos add constraint produtos_selo_check
  check (selo in ('', 'mais-vendido', 'novo'));
alter table public.produtos drop constraint if exists produtos_preco_antigo_check;
alter table public.produtos add constraint produtos_preco_antigo_check
  check (preco_antigo is null or preco_antigo > 0);

-- Verificação
select slug, nome, selo, preco, preco_antigo from public.produtos
where selo <> '' or preco_antigo is not null;
