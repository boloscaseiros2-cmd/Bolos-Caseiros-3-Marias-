import { exigirAdmin, EDICAO_NAO_LIBERADA } from "@/lib/admin-servidor";
import { supabaseServidor, cabecalhosServidor, hashSenha } from "@/lib/conta-servidor";
import { jsonApi, lerCorpoJson, limitarTaxa, origemPermitida } from "@/lib/servidor-seguranca";

// Usuários da loja (só admin): lista de contas, detalhe com últimos
// pedidos e avaliações, e redefinição de senha para recuperação.
// A senha do cliente NUNCA aparece: ela fica guardada só como hash
// scrypt, nem a dona consegue ver. Para recuperar, a dona define uma
// senha nova aqui e passa para a pessoa pelo WhatsApp.
export async function GET(req: Request) {
  const limite = await limitarTaxa(req, { escopo: "admin-usuarios", limite: 60, janelaSegundos: 600 });
  if (!limite.permitido) return jsonApi({ ok: false, erro: "Muitas tentativas. Aguarde alguns minutos." }, { status: 429 });
  const admin = await exigirAdmin(req);
  if (!admin.ok) return admin.resposta;
  const sb = supabaseServidor();
  if (!sb) return jsonApi({ ok: false, erro: EDICAO_NAO_LIBERADA }, { status: 503 });
  const cab = cabecalhosServidor(sb.chave);
  const id = new URL(req.url).searchParams.get("id");
  try {
    if (!id) {
      const r = await fetch(`${sb.url}/rest/v1/clientes?select=id,nome,telefone,created_at&order=nome.asc&limit=500`, { headers: cab, cache: "no-store" });
      if (!r.ok) return jsonApi({ ok: false, erro: EDICAO_NAO_LIBERADA }, { status: 503 });
      return jsonApi({ ok: true, usuarios: await r.json() });
    }
    const [rc, rp, ra] = await Promise.all([
      fetch(`${sb.url}/rest/v1/clientes?select=id,nome,telefone,created_at&id=eq.${encodeURIComponent(id)}&limit=1`, { headers: cab, cache: "no-store" }),
      fetch(`${sb.url}/rest/v1/pedidos?select=id,codigo,total,status,criado_em,itens&usuario_id=eq.${encodeURIComponent(id)}&order=criado_em.desc&limit=10`, { headers: cab, cache: "no-store" }),
      fetch(`${sb.url}/rest/v1/avaliacoes?select=id,nota,comentario,created_at&usuario_id=eq.${encodeURIComponent(id)}&order=created_at.desc&limit=10`, { headers: cab, cache: "no-store" }),
    ]);
    if (!rc.ok) return jsonApi({ ok: false, erro: EDICAO_NAO_LIBERADA }, { status: 503 });
    const clientes = await rc.json().catch(() => []);
    if (!Array.isArray(clientes) || !clientes[0]) return jsonApi({ ok: false, erro: "Usuário não encontrado." }, { status: 404 });
    return jsonApi({
      ok: true,
      usuario: clientes[0],
      pedidos: rp.ok ? await rp.json().catch(() => []) : [],
      avaliacoes: ra.ok ? await ra.json().catch(() => []) : [],
    });
  } catch {
    return jsonApi({ ok: false, erro: EDICAO_NAO_LIBERADA }, { status: 503 });
  }
}

export async function POST(req: Request) {
  if (!origemPermitida(req)) return jsonApi({ ok: false, erro: "Origem não permitida." }, { status: 403 });
  const limite = await limitarTaxa(req, { escopo: "admin-usuarios", limite: 30, janelaSegundos: 600 });
  if (!limite.permitido) return jsonApi({ ok: false, erro: "Muitas tentativas. Aguarde alguns minutos." }, { status: 429 });
  const admin = await exigirAdmin(req);
  if (!admin.ok) return admin.resposta;
  const lido = await lerCorpoJson(req, 4 * 1024);
  if (!lido.ok) return jsonApi({ ok: false, erro: lido.erro }, { status: lido.status });
  const id = typeof lido.corpo.id === "string" ? lido.corpo.id : "";
  const senha = typeof lido.corpo.senha === "string" ? lido.corpo.senha : "";
  if (!id || senha.length < 6 || senha.length > 72) {
    return jsonApi({ ok: false, erro: "Informe uma senha nova com pelo menos 6 letras ou números." }, { status: 400 });
  }
  const sb = supabaseServidor();
  if (!sb) return jsonApi({ ok: false, erro: EDICAO_NAO_LIBERADA }, { status: 503 });
  const r = await fetch(`${sb.url}/rest/v1/clientes?id=eq.${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { ...cabecalhosServidor(sb.chave), "content-type": "application/json", prefer: "return=minimal" },
    body: JSON.stringify({ senha_hash: await hashSenha(senha) }),
  });
  if (!r.ok) return jsonApi({ ok: false, erro: EDICAO_NAO_LIBERADA }, { status: 503 });
  return jsonApi({ ok: true });
}
