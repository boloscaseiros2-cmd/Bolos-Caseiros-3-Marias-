import { NextResponse } from "next/server";
import { createHash, createHmac } from "crypto";
import { normalizarUrlSupabase, limparValorEnv } from "@/lib/supabase/publico";

// Helpers de segurança das rotas /api (somente servidor — nunca importar
// de componente do navegador): origem, tamanho de payload, limite de taxa
// compartilhado, escape de ilike e tipo real de arquivo por magic bytes.

// Toda resposta de API sai sem cache compartilhado: nada de pedido, cupom
// guardado em cache de proxy/navegador.
export function jsonApi(corpo: unknown, init?: { status?: number; headers?: Record<string, string> }) {
  return NextResponse.json(corpo, {
    status: init?.status ?? 200,
    headers: { "Cache-Control": "private, no-store", ...(init?.headers ?? {}) },
  });
}

// POST de outro site (CSRF/formulário externo) é recusado: Sec-Fetch-Site
// cross-site ou Origin de outro host. Sem Origin (app/curl) não bloqueia —
// quem protege esses casos é autenticação/limite de taxa.
export function origemPermitida(req: Request): boolean {
  const secFetch = (req.headers.get("sec-fetch-site") ?? "").toLowerCase();
  if (secFetch === "cross-site") return false;
  const origin = req.headers.get("origin");
  if (!origin) return true;
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (!host) return false;
  try {
    return new URL(origin).host === host.split(",")[0].trim();
  } catch {
    return false;
  }
}

export type ResultadoJson =
  | { ok: true; corpo: Record<string, unknown> }
  | { ok: false; status: number; erro: string };

// Lê JSON com teto de tamanho (content-length e tamanho real), exige
// content-type JSON e objeto não-nulo (array/número/texto viram 400, não 500).
export async function lerCorpoJson(req: Request, maxBytes: number): Promise<ResultadoJson> {
  const tipo = (req.headers.get("content-type") ?? "").toLowerCase();
  if (!tipo.startsWith("application/json")) {
    return { ok: false, status: 415, erro: "Formato inválido." };
  }
  const declarado = Number(req.headers.get("content-length") ?? 0);
  if (Number.isFinite(declarado) && declarado > maxBytes) {
    return { ok: false, status: 413, erro: "Dados muito grandes." };
  }
  let bruto: string;
  try {
    bruto = await req.text();
  } catch {
    return { ok: false, status: 400, erro: "Dados inválidos." };
  }
  if (new TextEncoder().encode(bruto).length > maxBytes) {
    return { ok: false, status: 413, erro: "Dados muito grandes." };
  }
  let dados: unknown;
  try {
    dados = JSON.parse(bruto);
  } catch {
    return { ok: false, status: 400, erro: "Dados inválidos." };
  }
  if (!dados || typeof dados !== "object" || Array.isArray(dados)) {
    return { ok: false, status: 400, erro: "Dados inválidos." };
  }
  return { ok: true, corpo: dados as Record<string, unknown> };
}

// Escapa curingas do ilike do PostgREST: sem isso "%" casaria com qualquer
// cupom. A comparação continua sem diferenciar maiúsculas/minúsculas.
// Texto livre do cliente (nome, observação, endereço, comentário) é só
// texto: tira caracteres de controle e < > para nunca virar marcação
// em nenhuma tela (o React já escapa; isto é a segunda trava, no
// servidor). Observação nunca é instrução executada: não há chatbot
// nem IA lendo o pedido, ela só vai escrita para a loja.
export function limparTexto(valor: string): string {
  return valor.replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim();
}

export function escaparIlike(valor: string): string {
  return valor.replace(/[\\%_]/g, (c) => `\\${c}`);
}

export type TipoArquivo = { mime: string; ext: string };

// Tipo real pelos primeiros bytes (magic bytes), nunca pelo nome nem pelo
// content-type declarado: JPEG, PNG, WebP e PDF.
export function detectarArquivo(bytes: Uint8Array): TipoArquivo | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mime: "image/jpeg", ext: "jpg" };
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a
  ) {
    return { mime: "image/png", ext: "png" };
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  ) {
    return { mime: "image/webp", ext: "webp" };
  }
  if (
    bytes.length >= 5 &&
    bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  ) {
    return { mime: "application/pdf", ext: "pdf" };
  }
  return null;
}

export function sha256Hex(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

// ---- Limite de taxa -------------------------------------------------------
// Compartilhado entre instâncias pela RPC registrar_tentativa
// (supabase/006_seguranca.sql),
// com timeout curto. Antes do SQL (ou se a RPC falhar), cai para memória
// da instância — fail-open controlado, nunca quebra a rota. A chave é um
// HMAC do IP: IP cru não vai para o banco nem para o log.

function ipDoPedido(req: Request): string {
  return (
    req.headers.get("x-real-ip") ??
    req.headers.get("x-forwarded-for")?.split(",")[0].trim() ??
    "desconhecido"
  );
}

function chaveLimite(escopo: string, ip: string): string {
  const segredo =
    process.env.RATE_LIMIT_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "cardapio-rate-limit-sem-segredo-configurado";
  const hmac = createHmac("sha256", segredo)
    .update(`cardapio-rate-limit-v1:${escopo}:${ip}`)
    .digest("hex");
  return `${escopo}:${hmac}`;
}

const memoria = new Map<string, { contagem: number; expira: number }>();
let rpcIndisponivelAte = 0;

function contarMemoria(chave: string, janelaSegundos: number, contar: boolean): number {
  const agora = Date.now();
  if (memoria.size > 5000) {
    memoria.forEach((v, k) => { if (v.expira <= agora) memoria.delete(k); });
    if (memoria.size > 10000) memoria.clear();
  }
  const atual = memoria.get(chave);
  if (!atual || atual.expira <= agora) {
    if (!contar) return 0;
    memoria.set(chave, { contagem: 1, expira: agora + janelaSegundos * 1000 });
    return 1;
  }
  if (contar) atual.contagem += 1;
  return atual.contagem;
}

async function contarCompartilhado(
  chave: string, limite: number, janelaSegundos: number, contar: boolean
): Promise<number | null> {
  const url = normalizarUrlSupabase(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const chaveServico = limparValorEnv(process.env.SUPABASE_SERVICE_ROLE_KEY);
  if (!url || !chaveServico || Date.now() < rpcIndisponivelAte) return null;
  try {
    const r = await fetch(`${url}/rest/v1/rpc/registrar_tentativa`, {
      method: "POST",
      headers: {
        apikey: chaveServico, Authorization: `Bearer ${chaveServico}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        p_chave: chave, p_limite: limite,
        p_janela_segundos: janelaSegundos, p_contar: contar,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(800),
    });
    if (!r.ok) throw new Error(`rpc ${r.status}`);
    const contagem = Number(await r.json().catch(() => NaN));
    if (!Number.isFinite(contagem)) throw new Error("rpc resposta inválida");
    return contagem;
  } catch {
    // RPC ausente (SQL de segurança não rodado) ou banco lento: usa memória por 60s
    // sem ficar tentando a cada requisição.
    rpcIndisponivelAte = Date.now() + 60_000;
    return null;
  }
}

// contar=true registra a tentativa e permite até `limite` na janela.
// contar=false só consulta, sem registrar a tentativa.
export async function limitarTaxa(
  req: Request,
  opcoes: { escopo: string; limite: number; janelaSegundos: number; contar?: boolean }
): Promise<{ permitido: boolean; contagem: number }> {
  const contar = opcoes.contar !== false;
  const chave = chaveLimite(opcoes.escopo, ipDoPedido(req));
  const contagem =
    (await contarCompartilhado(chave, opcoes.limite, opcoes.janelaSegundos, contar)) ??
    contarMemoria(chave, opcoes.janelaSegundos, contar);
  return {
    permitido: contar ? contagem <= opcoes.limite : contagem < opcoes.limite,
    contagem,
  };
}

// Limite de taxa por identificador (ex.: telefone no login), além do
// limite por IP: trocar de IP não zera as tentativas contra um número.
// O identificador entra só como HMAC, nunca cru no banco/log.
export async function limitarTaxaIdentificador(
  opcoes: { escopo: string; identificador: string; limite: number; janelaSegundos: number }
): Promise<{ permitido: boolean; contagem: number }> {
  const chave = chaveLimite(opcoes.escopo, opcoes.identificador);
  const contagem =
    (await contarCompartilhado(chave, opcoes.limite, opcoes.janelaSegundos, true)) ??
    contarMemoria(chave, opcoes.janelaSegundos, true);
  return { permitido: contagem <= opcoes.limite, contagem };
}

// Identidade do cliente para o limite de cupom por cliente: HMAC do
// telefone (ou da conta), sem guardar o número cru na tabela de usos.
export function hashIdentidadeCliente(identidade: string): string {
  const segredo =
    process.env.RATE_LIMIT_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "cardapio-rate-limit-sem-segredo-configurado";
  return createHmac("sha256", segredo)
    .update(`cupom-cliente-v1:${identidade}`)
    .digest("hex");
}
