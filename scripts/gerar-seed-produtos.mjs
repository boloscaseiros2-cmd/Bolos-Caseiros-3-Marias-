// Gera supabase/008_produtos.sql (fase B) com o seed dos produtos
// atuais lido direto de src/data/catalogo.ts + src/data/adicionais.ts,
// para nome/preço/foto/grupos nunca divergirem do código por erro de
// digitação. Rode de novo se o catálogo do código mudar ANTES de o SQL
// rodar na loja; depois que a dona editar no site, o banco manda e o
// seed é "on conflict do nothing" (nunca sobrescreve edição).
// Uso: node scripts/gerar-seed-produtos.mjs
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const raiz = fileURLToPath(new URL("..", import.meta.url));
const tmp = mkdtempSync(join(tmpdir(), "seed-produtos-"));
function copiar(origem, destino, trocas = []) {
  let s = readFileSync(join(raiz, origem), "utf8");
  for (const [de, para] of trocas) s = s.split(de).join(para);
  writeFileSync(join(tmp, destino), s);
}
copiar("src/data/adicionais.ts", "adicionais.ts");
copiar("src/data/catalogo.ts", "catalogo.ts", [
  ['from "@/data/adicionais"', 'from "./adicionais.ts"'],
]);

const { PRODUTOS, CATEGORIAS } = await import(
  pathToFileURL(join(tmp, "catalogo.ts")).href
);
const { gruposDe } = await import(pathToFileURL(join(tmp, "adicionais.ts")).href);

const texto = (v) => (v === null || v === undefined
  ? "null"
  : `'${String(v).replace(/'/g, "''")}'`);
const numero = (v) => (v === null || v === undefined ? "null" : String(v));

const linhas = PRODUTOS.map((p, i) => {
  const grupos = JSON.stringify(gruposDe(p.slug, p.categoria));
  return `  (${texto(p.slug)}, ${texto(p.nome)}, ${texto(p.categoria)}, `
    + `${numero(p.preco)}, ${texto(p.observacao)}, ${p.pendente ? "true" : "false"}, `
    + `${texto(p.foto ?? null)}, false, ${i}, ${texto(grupos)}::jsonb)`;
});

const sql = `-- 008 — Produtos editáveis dentro da própria loja (fase B do modo
-- de edição inline, sem painel): catálogo no banco para a dona
-- editar nome, preço, descrição, foto e pausar/reativar (esgotado)
-- direto no cardápio, logada com o telefone de ADMIN_TELEFONES.
-- Seed idempotente dos ${PRODUTOS.length} produtos atuais (${CATEGORIAS.length} categorias,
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
    check (categoria in (${CATEGORIAS.map((c) => texto(c.slug)).join(", ")})),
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
${linhas.join(",\n")}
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
`;

writeFileSync(join(raiz, "supabase/008_produtos.sql"), sql);
console.log(`supabase/008_produtos.sql gerado com ${PRODUTOS.length} produtos.`);
