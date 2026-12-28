-- 004 — Cupons de desconto.
-- Nesta base não há painel: a loja cadastra/edita cupom direto no
-- Supabase (Table Editor > cupons): codigo, tipo ('reais' ou
-- 'porcentagem'), valor, minimo (subtotal mínimo), limite_usos
-- (null = sem limite) e ativo. Exemplo de linha (apague/ajuste):
--   codigo='BEMVINDO10', tipo='porcentagem', valor=10, minimo=0, ativo=true
-- O cliente NÃO lista cupons: a conferência de um código é feita no
-- servidor (rota /api/cupom) com a service_role.
-- Rode no Supabase: SQL Editor > New query > Run. Não apaga nada.
create table if not exists public.cupons (
  id bigint generated always as identity primary key,
  codigo text not null,
  tipo text not null check (tipo in ('reais', 'porcentagem')),
  valor numeric(10,2) not null check (valor > 0),
  minimo numeric(10,2) not null default 0 check (minimo >= 0),
  limite_usos int check (limite_usos is null or limite_usos > 0),
  usos int not null default 0 check (usos >= 0),
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);
create unique index if not exists cupons_codigo_unico
  on public.cupons (lower(codigo));

alter table public.cupons add column if not exists limite_usos int
  check (limite_usos is null or limite_usos > 0);
alter table public.cupons add column if not exists usos int not null default 0
  check (usos >= 0);

-- Cupom de porcentagem nunca passa de 100.
do $$
begin
  if not exists (
    select 1 from pg_constraint
     where conrelid = 'public.cupons'::regclass
       and conname = 'cupons_porcentagem_maxima'
  ) then
    begin
      alter table public.cupons
        add constraint cupons_porcentagem_maxima
        check (tipo <> 'porcentagem' or valor <= 100);
    exception when check_violation then
      raise notice 'cupons_porcentagem_maxima não aplicada: existe cupom de porcentagem acima de 100. Corrija e rode de novo.';
    end;
  end if;
end $$;

-- Consome um uso de forma atômica: só incrementa se o cupom estiver ativo
-- e ainda não tiver atingido o limite. Dois pedidos simultâneos disputando
-- o último uso: só um consegue (retorna true), o outro retorna false.
create or replace function public.consumir_cupom(p_codigo text)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_id bigint;
begin
  update public.cupons
     set usos = usos + 1
   where lower(codigo) = lower(trim(p_codigo))
     and ativo
     and (limite_usos is null or usos < limite_usos)
  returning id into v_id;
  return v_id is not null;
end $$;
revoke execute on function public.consumir_cupom(text) from public, anon, authenticated;
grant execute on function public.consumir_cupom(text) to service_role;

alter table public.cupons enable row level security;
revoke all on public.cupons from anon, authenticated;
-- Sem policy de leitura pública: ninguém lista os cupons pelo navegador.
grant all on public.cupons to service_role;

select codigo, tipo, valor, minimo, limite_usos, usos, ativo from public.cupons order by criado_em;
