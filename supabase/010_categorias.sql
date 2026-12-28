-- 010 — Categorias editáveis pelo login especial (dona logada dentro
-- da própria loja, sem painel): adicionar categoria nova direto no
-- cardápio. As 4 atuais entram como seed; categoria nova criada no
-- site mora nesta tabela e aparece no trilho/seções na ordem.
-- Também libera produtos.categoria para aceitar categoria nova
-- (antes a trava só aceitava as 4 do código).
-- Lida/escrita SOMENTE pelo servidor (service_role): RLS ligado e
-- nenhuma policy para anon/authenticated.
-- Rode no Supabase: SQL Editor > New query > Run. Não apaga nada e
-- pode rodar de novo (idempotente). Rode os arquivos em ordem.
create table if not exists public.categorias (
  slug text primary key
    check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 120),
  nome text not null check (char_length(trim(nome)) between 2 and 80),
  emoji text not null default '' check (char_length(emoji) <= 8),
  ordem int not null default 0,
  atualizado_em timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.categorias enable row level security;
revoke all on public.categorias from public, anon, authenticated;
grant all on public.categorias to service_role;

insert into public.categorias (slug, nome, emoji, ordem) values
  ('sobremesas-da-vovo', 'Sobremesas da Vovó', '🍮', 0),
  ('bolos-recheados', 'Bolos recheados das vovós três Marias', '🎂', 1),
  ('bolos-simples', 'Bolos Simples das Vovós três Marias', '🍰', 2),
  ('bebidas', 'Bebidas', '🥤', 3)
on conflict (slug) do nothing;

-- Produto pode ficar em categoria criada no site: sai a trava das 4
-- fixas, entra só o formato do slug.
alter table public.produtos drop constraint if exists produtos_categoria_check;
alter table public.produtos drop constraint if exists produtos_categoria_formato;
alter table public.produtos add constraint produtos_categoria_formato
  check (categoria ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(categoria) <= 120);

create or replace function public.marcar_atualizacao() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;
revoke execute on function public.marcar_atualizacao() from public, anon, authenticated;

drop trigger if exists categorias_atualizado on public.categorias;
create trigger categorias_atualizado before update on public.categorias
  for each row execute function public.marcar_atualizacao();

-- Verificação
select slug, nome, ordem from public.categorias order by ordem, slug;
