-- 006 — Segurança: limite de taxa compartilhado, idempotência e hash do
-- comprovante nos pedidos, estorno de cupom e revogação de privilégios
-- públicos residuais. (O teto de 100% do cupom já está no 004.)
-- Rode no Supabase: SQL Editor > New query > Run. Não apaga nada e pode
-- rodar de novo (idempotente). O site funciona antes deste SQL: as rotas
-- têm fallback (memória para limite de taxa, insert sem as colunas novas).

-- 1) Limite de taxa compartilhado entre instâncias -------------------------
-- chave = escopo + HMAC do IP (IP cru nunca é gravado).
create table if not exists public.rate_limits (
  chave text primary key,
  contagem int not null default 0 check (contagem >= 0),
  janela_inicio timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
alter table public.rate_limits enable row level security;
revoke all on public.rate_limits from public, anon, authenticated;
grant all on public.rate_limits to service_role;

-- Registra (ou só consulta, p_contar=false) uma tentativa de forma atômica
-- e devolve a contagem atual da janela fixa. Quem chama decide o limite:
-- contar=true permite até p_limite; consulta permite se contagem < limite.
create or replace function public.registrar_tentativa(
  p_chave text,
  p_limite int,
  p_janela_segundos int,
  p_contar boolean default true
) returns int
language plpgsql security definer set search_path = '' as $$
declare
  v_contagem int;
begin
  if p_chave is null or char_length(p_chave) < 1 or char_length(p_chave) > 200
     or p_limite is null or p_limite < 1 or p_limite > 10000
     or p_janela_segundos is null or p_janela_segundos < 1 or p_janela_segundos > 86400 then
    raise exception 'parâmetros inválidos' using errcode = '22023';
  end if;

  if not coalesce(p_contar, true) then
    select contagem into v_contagem
      from public.rate_limits
     where chave = p_chave
       and janela_inicio > now() - make_interval(secs => p_janela_segundos);
    return coalesce(v_contagem, 0);
  end if;

  insert into public.rate_limits (chave, contagem, janela_inicio, atualizado_em)
  values (p_chave, 1, now(), now())
  on conflict (chave) do update
     set contagem = case
           when rate_limits.janela_inicio
                <= now() - make_interval(secs => p_janela_segundos)
           then 1
           else rate_limits.contagem + 1
         end,
         janela_inicio = case
           when rate_limits.janela_inicio
                <= now() - make_interval(secs => p_janela_segundos)
           then now()
           else rate_limits.janela_inicio
         end,
         atualizado_em = now()
  returning contagem into v_contagem;

  -- Limpeza oportunista de janelas velhas (1% das chamadas).
  if random() < 0.01 then
    delete from public.rate_limits
     where atualizado_em < now() - interval '1 day';
  end if;

  return v_contagem;
end $$;
revoke execute on function public.registrar_tentativa(text, int, int, boolean)
  from public, anon, authenticated;
grant execute on function public.registrar_tentativa(text, int, int, boolean)
  to service_role;

-- 2) Pedidos: idempotência + hash do comprovante ---------------------------
alter table public.pedidos add column if not exists idempotency_key uuid;
alter table public.pedidos add column if not exists comprovante_hash text;
create unique index if not exists pedidos_idempotency_key_idx
  on public.pedidos (idempotency_key) where idempotency_key is not null;
create index if not exists pedidos_comprovante_hash_idx
  on public.pedidos (comprovante_hash) where comprovante_hash is not null;
grant all on public.pedidos to service_role;

-- Estorno atômico de um uso de cupom (pedido que não gravou depois do
-- consumo). Nunca deixa usos negativo.
create or replace function public.estornar_cupom(p_codigo text)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_id bigint;
begin
  update public.cupons
     set usos = usos - 1
   where lower(codigo) = lower(trim(p_codigo))
     and usos > 0
  returning id into v_id;
  return v_id is not null;
end $$;
revoke execute on function public.estornar_cupom(text)
  from public, anon, authenticated;
grant execute on function public.estornar_cupom(text) to service_role;

-- 3) Privilégios públicos residuais ----------------------------------------
-- PUBLIC não precisa de nada nas tabelas do site (anon/authenticated têm
-- grants próprios onde a leitura é pública de propósito).
do $$
declare
  t text;
begin
  foreach t in array array[
    'perfis', 'avaliacoes', 'pedidos', 'cupons', 'enderecos_clientes',
    'avisar_quando_abrir', 'rate_limits'
  ] loop
    if to_regclass('public.' || t) is not null then
      execute format('revoke all on table public.%I from public', t);
    end if;
  end loop;

  -- Sequência de identidade de cupons: ninguém de fora mexe.
  foreach t in array array['cupons_id_seq'] loop
    if to_regclass('public.' || t) is not null then
      execute format(
        'revoke all on sequence public.%I from public, anon, authenticated', t
      );
    end if;
  end loop;

  -- Funções de trigger não são chamáveis pela API.
  if to_regprocedure('public.marcar_atualizacao()') is not null then
    execute 'revoke execute on function public.marcar_atualizacao() from public, anon, authenticated';
  end if;
  if to_regprocedure('public.criar_perfil()') is not null then
    execute 'revoke execute on function public.criar_perfil() from public, anon, authenticated';
  end if;
end $$;

-- Avaliações: visitante (anon) lê só as colunas públicas, sem usuario_id.
-- Quem está logado mantém a leitura para achar a própria avaliação.
do $$
begin
  if to_regclass('public.avaliacoes') is not null then
    execute 'revoke select on public.avaliacoes from anon';
    execute 'grant select (id, nome, nota, comentario, created_at) on public.avaliacoes to anon';
  end if;
end $$;

-- 4) Bucket privado de comprovantes: limites e tipos reafirmados ----------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('comprovantes', 'comprovantes', false, 5242880,
        array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do update
  set public = false,
      file_size_limit = 5242880,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

-- Verificação (descomente e rode separado, se quiser conferir):
-- select relname, relrowsecurity from pg_class
--  where relnamespace = 'public'::regnamespace and relkind = 'r' order by relname;
-- select proname from pg_proc
--  where pronamespace = 'public'::regnamespace
--    and proname in ('registrar_tentativa', 'estornar_cupom', 'consumir_cupom');
-- select indexname from pg_indexes
--  where schemaname = 'public'
--    and indexname in ('pedidos_idempotency_key_idx', 'pedidos_comprovante_hash_idx');
-- select id, public, file_size_limit, allowed_mime_types from storage.buckets
--  where id = 'comprovantes';
-- select count(*) from public.rate_limits;
