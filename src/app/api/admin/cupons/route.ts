import { EDICAO_NAO_LIBERADA, exigirAdmin } from "@/lib/admin-servidor";
import {
  validarCupomEditado, validarCupomNovo,
} from "@/lib/loja-admin-validacao";
import {
  buscarCupomLoja, criarCupomLoja, editarCupomLoja, listarCuponsLoja,
  type ResultadoCupom,
} from "@/lib/pedidos-cupons-servidor";
import {
  jsonApi, lerCorpoJson, limitarTaxa, origemPermitida,
} from "@/lib/servidor-seguranca";

// Cupons da loja dentro da própria loja (fase C), sem painel
// (/admin continua não existindo). Só a dona: sessão válida +
// telefone em ADMIN_TELEFONES, conferidos aqui no servidor em toda
// chamada — sem sessão 401, sem ser admin 403, e nenhum cupom sai
// nessas recusas (cliente comum nunca lista cupons). Sem
// banco/tabela (SQL ainda não rodado), a lista volta vazia com
// liberado=false e salvar responde o recado amigável. O consumo de
// uso continua atômico na RPC consumir_cupom, só ao registrar
// pedido — criar/pausar aqui não mexe no contador de usos.

const CORPO_MAX = 2 * 1024;

function respostaCupom(resultado: ResultadoCupom) {
  if (resultado.ok) return jsonApi({ ok: true, cupom: resultado.cupom });
  if (resultado.motivo === "duplicado") {
    return jsonApi(
      { ok: false, erro: "Já existe um cupom com esse código. Escolha outro código ou edite o que já existe." },
      { status: 409 }
    );
  }
  if (resultado.motivo === "nao-encontrado") {
    return jsonApi(
      { ok: false, erro: "Este cupom não está mais na lista. Atualize a página." },
      { status: 404 }
    );
  }
  return jsonApi({ ok: false, erro: EDICAO_NAO_LIBERADA }, { status: 503 });
}

async function guardaEscrita(req: Request) {
  if (!origemPermitida(req)) {
    return jsonApi({ ok: false, erro: "Origem não permitida." }, { status: 403 });
  }
  const limite = await limitarTaxa(req, {
    escopo: "admin-cupons", limite: 30, janelaSegundos: 600,
  });
  if (!limite.permitido) {
    return jsonApi(
      { ok: false, erro: "Muitas tentativas. Aguarde alguns minutos." },
      { status: 429, headers: { "Retry-After": "600" } }
    );
  }
  const admin = await exigirAdmin(req);
  return admin.ok ? null : admin.resposta;
}

// Cupons cadastrados (mais novos primeiro) para /cupons-da-loja.
export async function GET(req: Request) {
  const admin = await exigirAdmin(req);
  if (!admin.ok) return admin.resposta;
  const { liberado, cupons } = await listarCuponsLoja();
  return jsonApi({ ok: true, liberado, cupons });
}

// Criar cupom: código 1–40 (letras, números, hífen, underline),
// tipo reais/porcentagem, valor > 0 (≤ 100 se porcentagem),
// mínimo ≥ 0 e limite de usos opcional > 0.
export async function POST(req: Request) {
  const recusa = await guardaEscrita(req);
  if (recusa) return recusa;
  const lido = await lerCorpoJson(req, CORPO_MAX);
  if (!lido.ok) {
    return jsonApi({ ok: false, erro: lido.erro }, { status: lido.status });
  }
  const validado = validarCupomNovo(lido.corpo);
  if (!validado.ok) {
    return jsonApi({ ok: false, erro: validado.erro }, { status: 400 });
  }
  return respostaCupom(await criarCupomLoja(validado.cupom));
}

// Pausar/reativar e editar valor, mínimo e limite de um cupom
// existente. O tipo gravado é conferido antes, para porcentagem
// nunca passar de 100 também na edição.
export async function PATCH(req: Request) {
  const recusa = await guardaEscrita(req);
  if (recusa) return recusa;
  const lido = await lerCorpoJson(req, CORPO_MAX);
  if (!lido.ok) {
    return jsonApi({ ok: false, erro: lido.erro }, { status: lido.status });
  }
  const idBruto = lido.corpo.id;
  const id = typeof idBruto === "number" && Number.isInteger(idBruto)
    ? idBruto : null;
  if (id === null || id <= 0) {
    return jsonApi(
      { ok: false, erro: "Cupom inválido. Atualize a página e tente de novo." },
      { status: 400 }
    );
  }
  const existente = await buscarCupomLoja(id);
  if (!existente) {
    // Sem banco/tabela a busca também volta vazia: o recado é o
    // mesmo das outras fases, sem detalhe técnico.
    const { liberado } = await listarCuponsLoja();
    return liberado
      ? jsonApi(
          { ok: false, erro: "Este cupom não está mais na lista. Atualize a página." },
          { status: 404 }
        )
      : jsonApi({ ok: false, erro: EDICAO_NAO_LIBERADA }, { status: 503 });
  }
  const validado = validarCupomEditado(lido.corpo, existente.tipo);
  if (!validado.ok) {
    return jsonApi({ ok: false, erro: validado.erro }, { status: 400 });
  }
  return respostaCupom(await editarCupomLoja(validado.cupom));
}
