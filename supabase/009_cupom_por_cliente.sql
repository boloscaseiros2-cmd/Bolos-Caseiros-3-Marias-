-- 009 — Cupom com limite por cliente (além do limite total do 004).
-- A loja define em cupons.limite_por_cliente quantas vezes o mesmo
-- cliente (mesmo número de celular, conferido no servidor) pode usar
-- aquele cupom: ex. 1 = uma vez por cliente. null = sem limite por
-- cliente (vale só o limite total limite_usos, como antes).
-- O consumo continua atômico: a RPC trava a linha do cupom, confere
-- limite total E por cliente, registra o uso e incrementa o contador
-- na mesma transação — dois pedidos simultâneos do mesmo cliente não
-- furam o limite. A tabela de usos guarda só um hash (HMAC) do
-- número, nunca o número cru.
-- Rode no Supabase: SQL Editor > New query > Run. Não apaga nada e
-- pode rodar de novo (idempotente). Antes deste SQL o site funciona
-- como antes (só limite total); depois, o limite por cliente vale
-- para os cupons em que a loja preencher limite_por_cliente.
alter table public.cupons add column if not exists limite_por_cliente int
  check (limite_por_cliente is null or limite_por_cliente > 0);

create table if not exists public.cupom_usos (
  id uuid primary key default gen_random_uuid(),
  codigo text not null,
  identidade text not null check (char_length(identidade) between 16 and 128),
  criado_em timestamptz not null default now()
);
create index if not exists cupom_usos_codigo_identidade_idx
  on public.cupom_usos (lower(codigo), identidade);
alter table public.cupom_usos enable row level security;
revoke all on public.cupom_usos from public, anon, authenticated;
grant all on public.cupom_usos to service_role;

-- Consome um uso conferindo limite total e por cliente.
-- Retorna: 'ok', 'limite' (total/inativo/inexistente) ou
-- 'limite_cliente' (este cliente já usou o máximo permitido).
create or replace function public.consumir_cupom_cliente(
  p_codigo text, p_identidade text
) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_cupom public.cupons%rowtype;
  v_usos_cliente int;
begin
  if p_codigo is null or p_identidade is null
     or char_length(p_identidade) < 16 or char_length(p_identidade) > 128 then
    return 'limite';
  end if;
  select * into v_cupom from public.cupons
   where lower(codigo) = lower(trim(p_codigo))
   for update;
  if not found or not v_cupom.ativo then
    return 'limite';
  end if;
  if v_cupom.limite_usos is not null and v_cupom.usos >= v_cupom.limite_usos then
    return 'limite';
  end if;
  if v_cupom.limite_por_cliente is not null then
    select count(*) into v_usos_cliente from public.cupom_usos
     where lower(codigo) = lower(v_cupom.codigo)
       and identidade = p_identidade;
    if v_usos_cliente >= v_cupom.limite_por_cliente then
      return 'limite_cliente';
    end if;
  end if;
  insert into public.cupom_usos (codigo, identidade)
  values (v_cupom.codigo, p_identidade);
  update public.cupons set usos = usos + 1 where id = v_cupom.id;
  return 'ok';
end $$;
revoke execute on function public.consumir_cupom_cliente(text, text)
  from public, anon, authenticated;
grant execute on function public.consumir_cupom_cliente(text, text)
  to service_role;

-- Estorno do consumo acima (pedido que não gravou depois de consumir):
-- apaga o uso mais recente daquele cliente e decrementa o contador,
-- sem deixar usos negativo.
create or replace function public.estornar_cupom_cliente(
  p_codigo text, p_identidade text
) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
begin
  delete from public.cupom_usos
   where id = (
     select id from public.cupom_usos
      where lower(codigo) = lower(trim(p_codigo))
        and identidade = p_identidade
      order by criado_em desc
      limit 1
   )
  returning id into v_id;
  update public.cupons
     set usos = usos - 1
   where lower(codigo) = lower(trim(p_codigo)) and usos > 0;
  return true;
end $$;
revoke execute on function public.estornar_cupom_cliente(text, text)
  from public, anon, authenticated;
grant execute on function public.estornar_cupom_cliente(text, text)
  to service_role;

-- Verificação: mostra os cupons com os dois limites.
select codigo, tipo, valor, minimo, limite_usos, limite_por_cliente, usos, ativo
  from public.cupons order by criado_em;
