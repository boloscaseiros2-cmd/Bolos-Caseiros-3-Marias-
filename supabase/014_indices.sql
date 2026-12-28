-- 014 — Índices para o site aguentar muita gente simultânea
-- (performance, 28/12/2026): consultas do cardápio, pedidos, cupons e
-- avaliações encontram as linhas sem varrer a tabela inteira.
-- Rode no Supabase: SQL Editor > New query > Run. Não apaga nada e
-- pode rodar de novo (idempotente). Sem ele o site funciona igual,
-- só o banco trabalha mais.
create index if not exists produtos_categoria_ordem_idx
  on public.produtos (categoria, ordem);
create index if not exists produtos_ordem_idx
  on public.produtos (ordem, slug);
create index if not exists categorias_ordem_idx
  on public.categorias (ordem, slug);
create index if not exists pedidos_criado_em_idx
  on public.pedidos (criado_em desc);
create index if not exists pedidos_telefone_idx
  on public.pedidos (telefone);
create index if not exists cupons_codigo_idx
  on public.cupons (codigo);
create index if not exists avaliacoes_criado_em_idx
  on public.avaliacoes (created_at desc);

-- Verificação
select indexname from pg_indexes
where schemaname = 'public' and indexname like '%_idx'
order by indexname;
