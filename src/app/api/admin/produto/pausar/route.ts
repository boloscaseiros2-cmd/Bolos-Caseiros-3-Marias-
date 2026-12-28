import { EDICAO_NAO_LIBERADA, exigirAdmin } from "@/lib/admin-servidor";
import { pausarProdutoServidor } from "@/lib/catalogo-servidor";
import { slugValido } from "@/lib/produto-validacao";
import {
  jsonApi, lerCorpoJson, limitarTaxa, origemPermitida,
} from "@/lib/servidor-seguranca";

// Pausar/despausar produto direto no card, sem abrir a folha de
// edição. Só a dona: sessão válida + telefone em ADMIN_TELEFONES,
// conferidos aqui no servidor em toda chamada.

export async function POST(req: Request) {
  if (!origemPermitida(req)) {
    return jsonApi({ ok: false, erro: "Origem não permitida." }, { status: 403 });
  }
  const limite = await limitarTaxa(req, {
    escopo: "admin-produto", limite: 120, janelaSegundos: 600,
  });
  if (!limite.permitido) {
    return jsonApi(
      { ok: false, erro: "Muitas tentativas. Aguarde alguns minutos." },
      { status: 429, headers: { "Retry-After": "600" } }
    );
  }
  const admin = await exigirAdmin(req);
  if (!admin.ok) return admin.resposta;
  const lido = await lerCorpoJson(req, 4 * 1024);
  if (!lido.ok) {
    return jsonApi({ ok: false, erro: lido.erro }, { status: lido.status });
  }
  if (!slugValido(lido.corpo.slug) || typeof lido.corpo.pausado !== "boolean") {
    return jsonApi({ ok: false, erro: "Produto inválido." }, { status: 400 });
  }
  const ok = await pausarProdutoServidor(lido.corpo.slug, lido.corpo.pausado);
  if (!ok) {
    return jsonApi({ ok: false, erro: EDICAO_NAO_LIBERADA }, { status: 503 });
  }
  return jsonApi({ ok: true, pausado: lido.corpo.pausado });
}
