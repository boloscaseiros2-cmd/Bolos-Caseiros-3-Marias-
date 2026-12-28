import { EDICAO_NAO_LIBERADA, exigirAdmin } from "@/lib/admin-servidor";
import {
  lerCatalogoServidor, salvarProdutoServidor,
} from "@/lib/catalogo-servidor";
import { validarProdutoAdmin } from "@/lib/produto-validacao";
import {
  jsonApi, lerCorpoJson, limitarTaxa, origemPermitida,
} from "@/lib/servidor-seguranca";

// Edição inline de produto (fase B): criar/editar/pausar direto no
// cardápio, sem painel (/admin continua não existindo). Só a dona:
// sessão válida + telefone em ADMIN_TELEFONES, conferidos aqui no
// servidor em toda chamada. Grupos de complementos não são editáveis
// nesta fase (preservados no banco); excluir é pausar, nunca apagar.
// Sem banco/tabela (SQL ainda não rodado), salvar responde o recado
// amigável, sem detalhe técnico.

const CORPO_MAX = 32 * 1024;

// A folha de edição pergunta se já pode salvar (tabela existe?).
export async function GET(req: Request) {
  const limite = await limitarTaxa(req, {
    escopo: "admin-produto", limite: 60, janelaSegundos: 600,
  });
  if (!limite.permitido) {
    return jsonApi(
      { ok: false, erro: "Muitas tentativas. Aguarde alguns minutos." },
      { status: 429, headers: { "Retry-After": "600" } }
    );
  }
  const admin = await exigirAdmin(req);
  if (!admin.ok) return admin.resposta;
  const { liberado } = await lerCatalogoServidor({ forcar: true });
  return jsonApi({ ok: true, liberado });
}

export async function POST(req: Request) {
  if (!origemPermitida(req)) {
    return jsonApi({ ok: false, erro: "Origem não permitida." }, { status: 403 });
  }
  const limite = await limitarTaxa(req, {
    escopo: "admin-produto", limite: 60, janelaSegundos: 600,
  });
  if (!limite.permitido) {
    return jsonApi(
      { ok: false, erro: "Muitas tentativas. Aguarde alguns minutos." },
      { status: 429, headers: { "Retry-After": "600" } }
    );
  }
  const admin = await exigirAdmin(req);
  if (!admin.ok) return admin.resposta;
  const lido = await lerCorpoJson(req, CORPO_MAX);
  if (!lido.ok) {
    return jsonApi({ ok: false, erro: lido.erro }, { status: lido.status });
  }
  const validado = validarProdutoAdmin(lido.corpo);
  if (!validado.ok) {
    return jsonApi({ ok: false, erro: validado.erro }, { status: 400 });
  }
  const resultado = await salvarProdutoServidor(validado.produto);
  if (!resultado.ok) {
    if (resultado.motivo === "nao-encontrado") {
      return jsonApi(
        { ok: false, erro: "Este produto não está mais no cardápio. Atualize a página." },
        { status: 404 }
      );
    }
    return jsonApi({ ok: false, erro: EDICAO_NAO_LIBERADA }, { status: 503 });
  }
  return jsonApi({ ok: true, produto: resultado.produto });
}
