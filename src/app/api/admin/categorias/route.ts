import { EDICAO_NAO_LIBERADA, exigirAdmin } from "@/lib/admin-servidor";
import {
  excluirCategoriaServidor, lerCatalogoServidor,
  renomearCategoriaServidor, salvarCategoriaServidor,
} from "@/lib/catalogo-servidor";
import { slugValido } from "@/lib/produto-validacao";
import {
  jsonApi, lerCorpoJson, limitarTaxa, limparTexto, origemPermitida,
} from "@/lib/servidor-seguranca";

// Categorias pelo login especial: listar as atuais (para a folha de
// produto) e adicionar categoria nova direto no cardápio, sem painel.
// Só a dona: sessão válida + telefone em ADMIN_TELEFONES, conferidos
// aqui no servidor. Sem a tabela (SQL 010 não rodado), responde o
// recado amigável, sem detalhe técnico.

export async function GET(req: Request) {
  const limite = await limitarTaxa(req, {
    escopo: "admin-categorias", limite: 60, janelaSegundos: 600,
  });
  if (!limite.permitido) {
    return jsonApi(
      { ok: false, erro: "Muitas tentativas. Aguarde alguns minutos." },
      { status: 429, headers: { "Retry-After": "600" } }
    );
  }
  const admin = await exigirAdmin(req);
  if (!admin.ok) return admin.resposta;
  const { categorias } = await lerCatalogoServidor({ forcar: true });
  return jsonApi({ ok: true, categorias });
}

export async function POST(req: Request) {
  if (!origemPermitida(req)) {
    return jsonApi({ ok: false, erro: "Origem não permitida." }, { status: 403 });
  }
  const limite = await limitarTaxa(req, {
    escopo: "admin-categorias", limite: 60, janelaSegundos: 600,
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
  const nome = typeof lido.corpo.nome === "string"
    ? limparTexto(lido.corpo.nome).slice(0, 80)
    : "";
  if (nome.length < 2) {
    return jsonApi({ ok: false, erro: "Informe o nome da categoria." }, { status: 400 });
  }
  const emoji = typeof lido.corpo.emoji === "string"
    ? lido.corpo.emoji.trim().slice(0, 8)
    : "";
  const resultado = await salvarCategoriaServidor(nome, emoji);
  if (!resultado.ok) {
    return jsonApi(
      {
        ok: false,
        erro: resultado.motivo === "ja-existe"
          ? "Já existe uma categoria com esse nome."
          : EDICAO_NAO_LIBERADA,
      },
      { status: resultado.motivo === "ja-existe" ? 409 : 503 }
    );
  }
  return jsonApi({ ok: true, categoria: resultado.categoria });
}

// Renomear categoria (nome + emoji) pelo login especial.
export async function PATCH(req: Request) {
  if (!origemPermitida(req)) {
    return jsonApi({ ok: false, erro: "Origem não permitida." }, { status: 403 });
  }
  const limite = await limitarTaxa(req, {
    escopo: "admin-categorias", limite: 60, janelaSegundos: 600,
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
  const nome = typeof lido.corpo.nome === "string"
    ? limparTexto(lido.corpo.nome).slice(0, 80)
    : "";
  if (!slugValido(lido.corpo.slug) || nome.length < 2) {
    return jsonApi({ ok: false, erro: "Informe o nome da categoria." }, { status: 400 });
  }
  const emoji = typeof lido.corpo.emoji === "string"
    ? lido.corpo.emoji.trim().slice(0, 8)
    : "";
  const ok = await renomearCategoriaServidor(lido.corpo.slug, nome, emoji);
  if (!ok) return jsonApi({ ok: false, erro: EDICAO_NAO_LIBERADA }, { status: 503 });
  return jsonApi({ ok: true });
}

// Excluir categoria: só se estiver sem produtos.
export async function DELETE(req: Request) {
  if (!origemPermitida(req)) {
    return jsonApi({ ok: false, erro: "Origem não permitida." }, { status: 403 });
  }
  const limite = await limitarTaxa(req, {
    escopo: "admin-categorias", limite: 60, janelaSegundos: 600,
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
  if (!lido.ok || !slugValido(lido.corpo.slug)) {
    return jsonApi({ ok: false, erro: "Categoria inválida." }, { status: 400 });
  }
  const resultado = await excluirCategoriaServidor(lido.corpo.slug);
  if (!resultado.ok) {
    return jsonApi(
      {
        ok: false,
        erro: resultado.motivo === "com-produtos"
          ? "Esta categoria ainda tem produtos. Mova os produtos para outra categoria no Editar de cada um e tente de novo."
          : EDICAO_NAO_LIBERADA,
      },
      { status: resultado.motivo === "com-produtos" ? 409 : 503 }
    );
  }
  return jsonApi({ ok: true });
}
