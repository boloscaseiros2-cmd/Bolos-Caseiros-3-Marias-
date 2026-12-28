-- 008 — Produtos editáveis dentro da própria loja (fase B do modo
-- de edição inline, sem painel): catálogo no banco para a dona
-- editar nome, preço, descrição, foto e pausar/reativar (esgotado)
-- direto no cardápio, logada com o telefone de ADMIN_TELEFONES.
-- Seed idempotente dos 21 produtos atuais (4 categorias,
-- gerado por scripts/gerar-seed-produtos.mjs a partir de
-- src/data/catalogo.ts + src/data/adicionais.ts, com os grupos de
-- complementos em jsonb): "on conflict do nothing" — rodar de novo
-- NUNCA sobrescreve edição já feita no site. Excluir produto não
-- existe: pausado=true tira do cardápio do cliente sem apagar linha
-- nem histórico de pedido.
-- Quem lê/escreve é SOMENTE o servidor do site (service_role, rotas
-- /api/catalogo e /api/admin/produto*): RLS ligado e nenhuma policy
-- para anon/authenticated na tabela. A foto trocada vai para o
-- bucket PÚBLICO produtos-fotos (até 5 MB, JPG/PNG/WebP), criado
-- aqui; leitura pública da foto, escrita só pelo servidor.
-- Antes deste SQL (ou sem ele), o site usa o catálogo do código e
-- funciona como sempre — a folha de edição avisa que ainda não
-- liberou, sem mensagem técnica para o cliente.
-- Rode no Supabase: SQL Editor > New query > Run. Não apaga nada e
-- pode rodar de novo (idempotente). Rode os arquivos em ordem.
create table if not exists public.produtos (
  slug text primary key
    check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 120),
  nome text not null check (char_length(nome) between 2 and 120),
  categoria text not null
    check (categoria in ('sobremesas-da-vovo', 'bolos-recheados', 'bolos-simples', 'bebidas')),
  -- null = preço a confirmar (pendente), igual ao catálogo do código.
  preco numeric check (preco is null or (preco >= 0 and preco <= 100000)),
  observacao text not null default ''
    check (char_length(observacao) <= 500),
  pendente boolean not null default false,
  foto text check (foto is null or char_length(foto) <= 600),
  pausado boolean not null default false,
  ordem int not null default 0,
  -- Grupos de complementos (src/data/adicionais.ts) em jsonb; nesta
  -- fase eles são preservados na edição, não editáveis na tela.
  grupos jsonb not null default '[]'::jsonb
    check (jsonb_typeof(grupos) = 'array'),
  atualizado_em timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.produtos enable row level security;
revoke all on public.produtos from public, anon, authenticated;
grant all on public.produtos to service_role;

-- Bucket público das fotos trocadas na edição (a foto atual do
-- cardápio continua em /fotos/... até a dona trocar).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'produtos-fotos', 'produtos-fotos', true, 5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Leitura pública só deste bucket (foto de produto é pública mesmo);
-- subir/trocar/apagar continua só pelo servidor (service_role).
drop policy if exists produtos_fotos_leitura_publica on storage.objects;
create policy produtos_fotos_leitura_publica on storage.objects
  for select to public
  using (bucket_id = 'produtos-fotos');

-- Seed dos produtos atuais do código (ordem = ordem do cardápio).
insert into public.produtos
  (slug, nome, categoria, preco, observacao, pendente, foto, pausado, ordem, grupos)
values
  ('bolos-de-pote-200g', 'Bolos de pote - 200g', 'sobremesas-da-vovo', 14.9, 'Bolos de pote artesanais. Escolha 1 sabor.', false, '/fotos/01-bolos-de-pote-200g.jpg', false, 0, '[{"id":"sabor","titulo":"Escolha o sabor","min":1,"max":1,"tipo":"unica","opcoes":[{"nome":"Brigadeiro"},{"nome":"Prestígio com brigadeiro"},{"nome":"Sensação com chocolate"},{"nome":"Ninho com chocolate"},{"nome":"Maracujá com chocolate"}]}]'::jsonb),
  ('banoffee-em-pote', 'Banoffee - (Banoffee em pote)', 'sobremesas-da-vovo', 18.9, 'Banana, doce de leite, chantilly e canela.', false, '/fotos/02-banoffee-em-pote.jpg', false, 1, '[{"id":"tamanho","titulo":"Escolha o tamanho","min":1,"max":1,"tipo":"unica","opcoes":[{"nome":"P - 160g","preco":18.9},{"nome":"G - 400g","preco":42.9}],"definePreco":true}]'::jsonb),
  ('caldas-artesanais-e-mousses', 'Caldas Artesanais e Mousses para Bolos', 'sobremesas-da-vovo', 7.9, 'Caldas e mousses artesanais para bolos (200g). Escolha a opção.', false, '/fotos/03-caldas-artesanais-e-mousses.jpg', false, 2, '[{"id":"opcao","titulo":"Escolha a opção","min":1,"max":1,"tipo":"unica","opcoes":[{"nome":"Calda de chocolate","preco":7.9},{"nome":"Mousse de leite ninho","preco":12.9},{"nome":"Mousse de maracujá","preco":12.9},{"nome":"Calda de morango","preco":7.9},{"nome":"Brigadeiro cremoso","preco":12.9}],"definePreco":true}]'::jsonb),
  ('pudim-leite-condensado', 'Pudim Leite Condensado', 'sobremesas-da-vovo', 35.9, 'Pudim de leite condensado caseiro.', false, '/fotos/04-pudim-leite-condensado.jpg', false, 3, '[]'::jsonb),
  ('torta-de-morango-com-chantilly-no-pote', 'Torta de morango com chantilly no pote', 'sobremesas-da-vovo', 19.9, 'Torta de morango com chantilly no pote. Serve 1 pessoa.', false, '/fotos/05-torta-de-morango-com-chantilly-no-pote.jpg', false, 4, '[]'::jsonb),
  ('brigadeiro-com-brigadeiro', 'Brigadeiro com brigadeiro', 'bolos-recheados', 59.9, 'Bolo de chocolate recheado e coberto com brigadeiro.', false, '/fotos/06-brigadeiro-com-brigadeiro.jpg', false, 5, '[{"id":"tamanho","titulo":"Escolha o tamanho","min":1,"max":1,"tipo":"unica","opcoes":[{"nome":"Pequeno","preco":59.9},{"nome":"Grande","preco":64.9}],"definePreco":true}]'::jsonb),
  ('prestigio-com-brigadeiro', 'Prestígio com brigadeiro', 'bolos-recheados', 59.9, 'Bolo de chocolate com prestígio (coco) e brigadeiro.', false, '/fotos/07-prestigio-com-brigadeiro.jpg', false, 6, '[{"id":"tamanho","titulo":"Escolha o tamanho","min":1,"max":1,"tipo":"unica","opcoes":[{"nome":"Pequeno","preco":59.9},{"nome":"Grande","preco":68.9}],"definePreco":true}]'::jsonb),
  ('bolo-de-cenoura-com-cobertura-e-recheio-de-brigadeiro', 'Bolo de cenoura com cobertura e recheio de brigadeiro', 'bolos-recheados', 49.9, 'Bolo de cenoura com cobertura e recheio de brigadeiro.', false, '/fotos/08-bolo-de-cenoura-com-cobertura-e-recheio-de-brigadeiro.jpg', false, 7, '[{"id":"tamanho","titulo":"Escolha o tamanho","min":1,"max":1,"tipo":"unica","opcoes":[{"nome":"Pequeno","preco":49.9},{"nome":"Grande","preco":59.9}],"definePreco":true}]'::jsonb),
  ('ninho-com-brigadeiro', 'Ninho com brigadeiro', 'bolos-recheados', 59.9, 'Bolo com recheio de leite ninho e brigadeiro. Serve 4 pessoas.', false, '/fotos/09-ninho-com-brigadeiro.jpg', false, 8, '[{"id":"tamanho","titulo":"Escolha o tamanho","min":1,"max":1,"tipo":"unica","opcoes":[{"nome":"Pequeno","preco":59.9},{"nome":"Grande","preco":68.9}],"definePreco":true}]'::jsonb),
  ('kit-kat', 'Kit Kat', 'bolos-recheados', 62.9, 'Bolo Kit Kat. Serve 4 pessoas.', false, '/fotos/10-kit-kat.jpg', false, 9, '[{"id":"tamanho","titulo":"Escolha o tamanho","min":1,"max":1,"tipo":"unica","opcoes":[{"nome":"Pequeno","preco":62.9},{"nome":"Grande","preco":72.9}],"definePreco":true}]'::jsonb),
  ('ninho-com-morango', 'Ninho com morango', 'bolos-recheados', 62.9, 'Bolo com ninho e morango.', false, '/fotos/11-ninho-com-morango.jpg', false, 10, '[{"id":"tamanho","titulo":"Escolha o tamanho","min":1,"max":1,"tipo":"unica","opcoes":[{"nome":"Pequeno","preco":62.9},{"nome":"Grande","preco":72.9}],"definePreco":true}]'::jsonb),
  ('maracuja-brigadeiro', 'Maracujá brigadeiro', 'bolos-recheados', 59.9, 'Bolo mesclado com mousse de maracujá e brigadeiro.', false, '/fotos/12-maracuja-brigadeiro.jpg', false, 11, '[{"id":"tamanho","titulo":"Escolha o tamanho","min":1,"max":1,"tipo":"unica","opcoes":[{"nome":"Pequeno","preco":59.9},{"nome":"Grande","preco":68.9}],"definePreco":true}]'::jsonb),
  ('maracuja-com-prestigio', 'Maracujá com prestígio', 'bolos-recheados', 59.9, 'Bolo com maracujá e prestígio.', false, '/fotos/13-maracuja-com-prestigio.jpg', false, 12, '[{"id":"tamanho","titulo":"Escolha o tamanho","min":1,"max":1,"tipo":"unica","opcoes":[{"nome":"Pequeno","preco":59.9},{"nome":"Grande","preco":68.9}],"definePreco":true}]'::jsonb),
  ('bolo-de-cenoura', 'Bolo de cenoura', 'bolos-simples', 22.9, 'Bolo caseiro de cenoura sem cobertura, aprox. 550g.', false, '/fotos/14-bolo-de-cenoura.jpg', false, 13, '[{"id":"tamanho","titulo":"Escolha o tamanho","min":1,"max":1,"tipo":"unica","opcoes":[{"nome":"Pequeno","preco":22.9},{"nome":"Grande","preco":34.9}],"definePreco":true}]'::jsonb),
  ('bolo-de-chocolate', 'Bolo de chocolate', 'bolos-simples', 22.9, 'Bolo caseiro de chocolate.', false, '/fotos/15-bolo-de-chocolate.jpg', false, 14, '[{"id":"tamanho","titulo":"Escolha o tamanho","min":1,"max":1,"tipo":"unica","opcoes":[{"nome":"Pequeno","preco":22.9},{"nome":"Grande","preco":34.9}],"definePreco":true}]'::jsonb),
  ('bolo-de-fuba-com-queijo', 'Bolo de fubá com queijo', 'bolos-simples', 24.9, 'Bolo de fubá com queijo.', false, '/fotos/16-bolo-de-fuba-com-queijo.jpg', false, 15, '[{"id":"tamanho","titulo":"Escolha o tamanho","min":1,"max":1,"tipo":"unica","opcoes":[{"nome":"Pequeno","preco":24.9},{"nome":"Grande","preco":34.9}],"definePreco":true}]'::jsonb),
  ('bolo-de-laranja', 'Bolo de laranja', 'bolos-simples', 22.9, 'Bolo caseiro de laranja.', false, '/fotos/17-bolo-de-laranja.jpg', false, 16, '[{"id":"tamanho","titulo":"Escolha o tamanho","min":1,"max":1,"tipo":"unica","opcoes":[{"nome":"Pequeno","preco":22.9},{"nome":"Grande","preco":34.9}],"definePreco":true}]'::jsonb),
  ('bolo-de-milho', 'Bolo de milho', 'bolos-simples', 24.9, 'Bolo de milho verde caseiro.', false, '/fotos/18-bolo-de-milho.jpg', false, 17, '[{"id":"tamanho","titulo":"Escolha o tamanho","min":1,"max":1,"tipo":"unica","opcoes":[{"nome":"Pequeno","preco":24.9},{"nome":"Grande","preco":34.9}],"definePreco":true}]'::jsonb),
  ('bolo-mesclado', 'Bolo mesclado', 'bolos-simples', 22.9, 'Bolo mesclado (baunilha e chocolate).', false, '/fotos/19-bolo-mesclado.jpg', false, 18, '[{"id":"tamanho","titulo":"Escolha o tamanho","min":1,"max":1,"tipo":"unica","opcoes":[{"nome":"Pequeno","preco":22.9},{"nome":"Grande","preco":34.9}],"definePreco":true}]'::jsonb),
  ('refrigerante-2-litros', 'Refrigerante 2 litros', 'bebidas', 14.9, 'Opções de sabor conforme disponibilidade (ex.: Coca-Cola, Guaraná e outros).', false, '/fotos/20-refrigerante-2-litros.jpg', false, 19, '[{"id":"sabor","titulo":"Escolha o sabor","min":0,"max":1,"tipo":"unica","opcoes":[{"nome":"Coca-Cola"},{"nome":"Guaraná"}]}]'::jsonb),
  ('refrigerante-lata', 'Refrigerante lata', 'bebidas', 6.9, 'Opções de sabor conforme disponibilidade.', false, '/fotos/21-refrigerante-lata.jpg', false, 20, '[]'::jsonb)
on conflict (slug) do nothing;

-- Carimbo de atualização (mesma função dos outros arquivos; ela
-- mexe em updated_at, e o servidor grava atualizado_em ao salvar).
-- Criada aqui também para este arquivo rodar sozinho, se preciso.
create or replace function public.marcar_atualizacao() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;
revoke execute on function public.marcar_atualizacao() from public, anon, authenticated;

drop trigger if exists produtos_atualizado on public.produtos;
create trigger produtos_atualizado before update on public.produtos
  for each row execute function public.marcar_atualizacao();

-- Verificação
select slug, nome, categoria, preco, pausado, ordem
  from public.produtos order by ordem;
