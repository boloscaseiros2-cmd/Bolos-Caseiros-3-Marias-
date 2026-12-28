import { clienteDaRequisicao } from "@/lib/conta-servidor";
import {
  lerConfigLojaServidor, salvarConfigLojaServidor,
} from "@/lib/config-loja-servidor";
import {
  modoDaConfig, statusLojaAgora, validarConfigLojaAdmin,
} from "@/lib/loja-horario";
import {
  jsonApi, lerCorpoJson, limitarTaxa, origemPermitida,
} from "@/lib/servidor-seguranca";

// Edição inline da loja (fase A): horário e status editados dentro
// da própria loja, sem painel (/admin continua não existindo).
// Só a dona: sessão válida + telefone em ADMIN_TELEFONES, conferidos
// aqui no servidor em toda chamada — o botão Editar escondido no
// navegador não é a proteção. Sem sessão ou sem ser admin, recusa
// sem devolver config nenhuma. Sem banco/tabela (SQL ainda não
// rodado), salvar responde o recado amigável, sem detalhe técnico.

const CORPO_MAX = 4 * 1024;
const NAO_LIBERADA = "A edição ainda não está liberada nesta loja.";

async function exigirAdmin(req: Request) {
  const cliente = await clienteDaRequisicao(req).catch(() => null);
  if (!cliente) {
    return {
      ok: false as const,
      resposta: jsonApi(
        { ok: false, erro: "Entre na sua conta para editar a loja." },
        { status: 401 }
      ),
    };
  }
  if (!cliente.admin) {
    return {
      ok: false as const,
      resposta: jsonApi(
        { ok: false, erro: "Esta conta não pode editar a loja." },
        { status: 403 }
      ),
    };
  }
  return { ok: true as const, cliente };
}

// Config atual para preencher a folha de edição + se já pode salvar.
export async function GET(req: Request) {
  const admin = await exigirAdmin(req);
  if (!admin.ok) return admin.resposta;
  const { config, liberado } = await lerConfigLojaServidor({ forcar: true });
  return jsonApi({
    ok: true,
    liberado,
    config: {
      abertura: config.abertura,
      fechamento: config.fechamento,
      diasSemana: config.diasSemana,
      modo: modoDaConfig(config.forcarAberta),
      mensagemFechada: config.mensagemFechada,
    },
  });
}

export async function POST(req: Request) {
  if (!origemPermitida(req)) {
    return jsonApi({ ok: false, erro: "Origem não permitida." }, { status: 403 });
  }
  const limite = await limitarTaxa(req, {
    escopo: "admin-loja", limite: 30, janelaSegundos: 600,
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
  const validado = validarConfigLojaAdmin(lido.corpo);
  if (!validado.ok) {
    return jsonApi({ ok: false, erro: validado.erro }, { status: 400 });
  }
  const salvou = await salvarConfigLojaServidor(validado.config);
  if (!salvou) {
    return jsonApi({ ok: false, erro: NAO_LIBERADA }, { status: 503 });
  }
  return jsonApi({
    ok: true,
    status: statusLojaAgora(new Date(), validado.config),
  });
}
