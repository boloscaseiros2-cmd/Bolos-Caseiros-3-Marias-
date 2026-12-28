import { createHmac, randomBytes, scrypt, timingSafeEqual } from "crypto";
import { fetchComTimeout, TIMEOUT_LEITURA_MS } from "@/lib/fetch-timeout";
import { normalizarUrlSupabase, limparValorEnv } from "@/lib/supabase/publico";

// Conta do cliente do jeito que o Gustavo pediu: só nome, telefone e
// senha. Sem e-mail, sem SMS, sem código de verificação.
// A conta mora na tabela public.clientes (supabase/001_clientes.sql),
// acessada SOMENTE pelo servidor com a service_role — o navegador
// nunca lê a tabela (RLS ligado, sem policy para anon/authenticated).
// Senha nunca em texto puro: hash scrypt com sal aleatório por conta.
// Sessão: cookie httpOnly assinado (HMAC) com o id do cliente e
// validade; o segredo deriva da service_role, que só existe no
// servidor. Sem Supabase configurado, tudo devolve null e o site
// degrada sem mensagem técnica — comprar pelo WhatsApp não exige conta.

export type ClienteConta = {
  id: string;
  nome: string;
  telefone: string;
  /** Dona/admin da loja: telefone listado em ADMIN_TELEFONES. */
  admin: boolean;
};

// Quem pode editar a loja por dentro (horário/status nesta fase):
// telefones em ADMIN_TELEFONES (variável de ambiente do servidor,
// separados por vírgula, só dígitos com DDD; +55 na frente também é
// aceito). Sem a variável, ninguém é admin — o site funciona como
// sempre, sem botão de edição para ninguém. A conferência é só no
// servidor; o navegador recebe apenas o sim/não em /api/conta.
function digitosTelefone(valor: string): string {
  const d = valor.replace(/\D/g, "");
  return d.length === 13 && d.startsWith("55") ? d.slice(2) : d;
}

export function telefoneEhAdmin(telefone: string): boolean {
  const lista = (process.env.ADMIN_TELEFONES ?? "")
    .split(",")
    .map((t) => digitosTelefone(t.trim()))
    .filter(Boolean);
  if (!lista.length) return false;
  return lista.includes(digitosTelefone(telefone));
}

export function supabaseServidor(): { url: string; chave: string } | null {
  const url = normalizarUrlSupabase(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const chave = limparValorEnv(process.env.SUPABASE_SERVICE_ROLE_KEY);
  if (!url || !chave) return null;
  if (/SEU-PROJETO|exemplo|ficticio/i.test(url) || /exemplo|ficticio/i.test(chave)) {
    return null;
  }
  return { url, chave };
}

export function cabecalhosServidor(chave: string): Record<string, string> {
  return { apikey: chave, Authorization: `Bearer ${chave}` };
}

// --- Senha (scrypt) ---------------------------------------------------

const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 64 } as const;

function derivar(senha: string, sal: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(senha, sal, SCRYPT.keylen, { N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p },
      (erro, chave) => (erro ? reject(erro) : resolve(chave)));
  });
}

// Formato gravado: scrypt$N$r$p$salBase64$hashBase64
export async function hashSenha(senha: string): Promise<string> {
  const sal = randomBytes(16);
  const hash = await derivar(senha, sal);
  return ["scrypt", SCRYPT.N, SCRYPT.r, SCRYPT.p,
    sal.toString("base64"), hash.toString("base64")].join("$");
}

export async function conferirSenha(senha: string, gravado: string): Promise<boolean> {
  try {
    const [tipo, n, r, p, salB64, hashB64] = String(gravado ?? "").split("$");
    if (tipo !== "scrypt" || !salB64 || !hashB64) return false;
    const esperado = Buffer.from(hashB64, "base64");
    const calculado = await new Promise<Buffer>((resolve, reject) => {
      scrypt(senha, Buffer.from(salB64, "base64"), esperado.length,
        { N: Number(n) || SCRYPT.N, r: Number(r) || SCRYPT.r, p: Number(p) || SCRYPT.p },
        (erro, chave) => (erro ? reject(erro) : resolve(chave)));
    });
    return calculado.length === esperado.length
      && timingSafeEqual(calculado, esperado);
  } catch {
    return false;
  }
}

// --- Sessão (cookie assinado) -----------------------------------------

export const COOKIE_CONTA = "bm_conta";
const SESSAO_DIAS = 30;

function segredoSessao(): string | null {
  const chave = limparValorEnv(process.env.SUPABASE_SERVICE_ROLE_KEY);
  if (!chave || /exemplo|ficticio/i.test(chave)) return null;
  return createHmac("sha256", chave).update("sessao-conta-bolos-3-marias").digest("hex");
}

function assinar(dados: string, segredo: string): string {
  return createHmac("sha256", segredo).update(dados).digest("base64url");
}

export function criarTokenSessao(clienteId: string): string | null {
  const segredo = segredoSessao();
  if (!segredo) return null;
  const dados = Buffer.from(JSON.stringify({
    sub: clienteId,
    exp: Math.floor(Date.now() / 1000) + SESSAO_DIAS * 86_400,
  })).toString("base64url");
  return `${dados}.${assinar(dados, segredo)}`;
}

export function cookieSessao(token: string): string {
  const seguro = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${COOKIE_CONTA}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSAO_DIAS * 86_400}${seguro}`;
}

export function cookieSair(): string {
  const seguro = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${COOKIE_CONTA}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${seguro}`;
}

function idDaSessao(req: Request): string | null {
  const segredo = segredoSessao();
  if (!segredo) return null;
  const cookies = req.headers.get("cookie") ?? "";
  const bruto = cookies.split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${COOKIE_CONTA}=`))
    ?.slice(COOKIE_CONTA.length + 1);
  if (!bruto) return null;
  const [dados, assinatura] = bruto.split(".");
  if (!dados || !assinatura) return null;
  const esperado = assinar(dados, segredo);
  const a = Buffer.from(assinatura);
  const b = Buffer.from(esperado);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const corpo = JSON.parse(Buffer.from(dados, "base64url").toString("utf8")) as
      { sub?: unknown; exp?: unknown };
    if (typeof corpo.sub !== "string" || !corpo.sub) return null;
    if (typeof corpo.exp !== "number" || corpo.exp < Date.now() / 1000) return null;
    return corpo.sub;
  } catch {
    return null;
  }
}

// Cliente logado da requisição (cookie de sessão conferido + linha da
// tabela clientes). null = visitante ou conta indisponível.
export async function clienteDaRequisicao(req: Request): Promise<ClienteConta | null> {
  const id = idDaSessao(req);
  const sb = supabaseServidor();
  if (!id || !sb) return null;
  try {
    const r = await fetchComTimeout(
      `${sb.url}/rest/v1/clientes?select=id,nome,telefone&id=eq.${encodeURIComponent(id)}&limit=1`,
      { headers: cabecalhosServidor(sb.chave), cache: "no-store" },
      TIMEOUT_LEITURA_MS
    );
    if (!r.ok) return null;
    const linhas = await r.json().catch(() => null);
    const linha = Array.isArray(linhas) ? linhas[0] : null;
    if (!linha?.id) return null;
    const telefone = String(linha.telefone ?? "");
    return {
      id: String(linha.id),
      nome: String(linha.nome ?? ""),
      telefone,
      admin: telefoneEhAdmin(telefone),
    };
  } catch {
    return null;
  }
}
