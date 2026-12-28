import { exigirAdmin } from "@/lib/admin-servidor";
import {
  moverCategoriaServidor, moverProdutoServidor,
} from "@/lib/catalogo-servidor";
import { slugValido } from "@/lib/produto-validacao";
import {
  jsonApi, lerCorpoJson, limitarTaxa, origemPermitida,
} from "@/lib/servidor-seguranca";

// Setinhas de ordem pelo login especial: produto sobe/desce dentro da
// categoria, categoria sobe/desce no trilho. Só a dona: sessão válida
// + telefone em ADMIN_TELEFONES, conferidos aqui no servidor.

export async function POST(req: Request) {
  if (!origemPermitida(req)) {
    return jsonApi({ ok: false, erro: "Origem não permitida." }, { status: 403 });
  }
  const limite = await limitarTaxa(req, {
    escopo: "admin-ordem", limite: 180, janelaSegundos: 600,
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
  const { tipo, slug, direcao } = lido.corpo;
  if (!slugValido(slug) || (direcao !== -1 && direcao !== 1)
    || (tipo !== "produto" && tipo !== "categoria")) {
    return jsonApi({ ok: false, erro: "Não foi possível mudar a ordem." }, { status: 400 });
  }
  const ok = tipo === "produto"
    ? await moverProdutoServidor(slug, direcao)
    : await moverCategoriaServidor(slug, direcao);
  if (!ok) {
    return jsonApi(
      { ok: false, erro: "Ele já está no limite da lista, ou a edição ainda não está liberada nesta loja." },
      { status: 409 }
    );
  }
  return jsonApi({ ok: true });
}
