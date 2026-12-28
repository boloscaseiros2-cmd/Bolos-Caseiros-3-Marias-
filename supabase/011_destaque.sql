-- 011 — Produto em destaque pelo login especial: no Editar de cada
-- produto, a dona marca "Produto em destaque" e ele entra no
-- carrossel/leque de destaques do começo da tela inicial.
-- Rode no Supabase: SQL Editor > New query > Run. Não apaga nada e
-- pode rodar de novo (idempotente). Rode os arquivos em ordem.
alter table public.produtos
  add column if not exists destaque boolean not null default false;

-- Verificação
select slug, nome, destaque from public.produtos where destaque;
