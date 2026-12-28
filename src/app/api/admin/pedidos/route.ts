import { EDICAO_NAO_LIBERADA, exigirAdmin } from "@/lib/admin-servidor";
import { validarMudancaStatus } from "@/lib/loja-admin-validacao";
import {
  listarPedidosLoja, mudarStatusPedidoLoja,
} from "@/lib/pedidos-cupons-servidor";
import {
  jsonApi, lerCorpoJson, limitarTaxa, origemPermitida,
} from "@/lib/servidor-seguranca";

// Pedidos da loja dentro da própria loja (fase C), sem painel
// (/admin continua não existindo). Só a dona: sessão válida +
// telefone em ADMIN_TELEFONES, conferidos aqui no servidor em toda
// chamada — sem sessão 401, sem ser admin 403, e nenhum dado de
// pedido sai nessas recusas. Sem banco/tabela (SQL ainda não
// rodado), a lista volta vazia com liberado=false e mudar status
// responde o recado amigável, sem detalhe técnico. O comprovante do
// Pix fica no bucket privado: aqui sai só "comprovante enviado".

const CORPO_MAX = 2 * 1024;

// Pedidos mais recentes (até 100, mais novos primeiro) para a
// página /pedidos-da-loja.
export async function GET(req: Request) {
  const admin = await exigirAdmin(req);
  if (!admin.ok) return admin.resposta;
  const { liberado, pedidos } = await listarPedidosLoja();
  return jsonApi({ ok: true, liberado, pedidos });
}

// Mudar o status de um pedido, validado contra a lista de status
// da tabela (em_analise, aprovado, negado, preparando, entregue,
// finalizado, cancelado, reembolsado).
async function mudarStatus(req: Request) {
  if (!origemPermitida(req)) {
    return jsonApi({ ok: false, erro: "Origem não permitida." }, { status: 403 });
  }
  const limite = await limitarTaxa(req, {
    escopo: "admin-pedidos", limite: 60, janelaSegundos: 600,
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
  const validado = validarMudancaStatus(lido.corpo);
  if (!validado.ok) {
    return jsonApi({ ok: false, erro: validado.erro }, { status: 400 });
  }
  const resultado = await mudarStatusPedidoLoja(validado.mudanca);
  if (!resultado.ok) {
    if (resultado.motivo === "nao-encontrado") {
      return jsonApi(
        { ok: false, erro: "Este pedido não está mais na lista. Atualize a página." },
        { status: 404 }
      );
    }
    return jsonApi({ ok: false, erro: EDICAO_NAO_LIBERADA }, { status: 503 });
  }
  return jsonApi({ ok: true, pedido: resultado.pedido });
}

export const PATCH = mudarStatus;
export const POST = mudarStatus;
