import { randomUUID, randomInt } from "crypto";
import { revalidarItens, validarItensServidor } from "@/lib/preco";
import { lerCatalogoServidor } from "@/lib/catalogo-servidor";
import { descontoDoCupom } from "@/lib/cupons";
import { MINIMO_PEDIDO, formatarMoeda } from "@/lib/entrega";
import { loja } from "@/config/loja";
import { lerStatusLojaServidor } from "@/lib/loja-servidor";
import { mensagemLojaFechada } from "@/lib/loja-horario";
import { clienteDaRequisicao } from "@/lib/conta-servidor";
import { validarCelularBR } from "@/lib/telefone";
import {
  jsonApi, origemPermitida, escaparIlike, limitarTaxa, detectarArquivo, sha256Hex,
  limparTexto, hashIdentidadeCliente,
} from "@/lib/servidor-seguranca";
import {
  fetchComTimeout, TIMEOUT_ESCRITA_MS, TIMEOUT_LEITURA_MS, TIMEOUT_UPLOAD_MS,
} from "@/lib/fetch-timeout";
import { consumirUsoCupom, estornarUsoCupom } from "@/lib/cupom-servidor";
import { removerMetadadosImagem } from "@/lib/imagem-servidor";

// Registro do pedido no servidor: cliente logado ou visitante.
// Nome/preço/desconto/taxa/total são recalculados aqui da fonte — do
// navegador só vêm itens (slug, opções, quantidade), dados de contato e
// o comprovante do Pix, que vai para o bucket privado "comprovantes".
// O pedido nasce 'em_analise' na tabela pedidos; a loja acompanha e
// muda o status direto no Supabase (nesta base não há painel) e confirma
// com o cliente pelo WhatsApp. Loja fechada é conferida aqui pelo
// horário da config (src/config/loja.ts) antes de cupom e upload;
// idempotency_key evita pedido duplicado em retry (coluna de
// supabase/006_seguranca.sql — antes dele, o registro segue sem a
// coluna, como já acontecia com o código curto).
const COMPROVANTE_MAX = 5 * 1024 * 1024;
const TOTAL_MAX = Math.floor(5.5 * 1024 * 1024);
const DADOS_MAX = 64 * 1024;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// ID curto e legível do pedido (ex.: PED-AB12CD, prefixo da config),
// gravado na coluna "codigo" (supabase/003_pedidos.sql).
// Sem letras/números que confundem (0/O, 1/I).
function gerarCodigo(): string {
  const alfabeto = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  let c = "";
  for (let i = 0; i < 6; i++) c += alfabeto[randomInt(alfabeto.length)];
  return `${loja.prefixoCodigoPedido}-${c}`;
}

function texto(v: unknown, max: number): string {
  return typeof v === "string" ? limparTexto(v).slice(0, max) : "";
}

type PedidoExistente = {
  id?: string; codigo?: string | null; total?: number; comprovante_path?: string | null;
};

export async function POST(req: Request) {
  if (!origemPermitida(req)) {
    return jsonApi({ ok: false, erro: "Origem não permitida." }, { status: 403 });
  }
  const declarado = Number(req.headers.get("content-length") ?? 0);
  if (Number.isFinite(declarado) && declarado > TOTAL_MAX) {
    return jsonApi({ ok: false, erro: "Dados do pedido muito grandes." }, { status: 413 });
  }
  const limite = await limitarTaxa(req, { escopo: "pedido", limite: 5, janelaSegundos: 600 });
  if (!limite.permitido) {
    return jsonApi(
      { ok: false, erro: "Muitas tentativas. Aguarde alguns minutos." },
      { status: 429, headers: { "Retry-After": "600" } }
    );
  }

  // Loja fechada primeiro: a mensagem completa (fechada + quando
  // volta) sai mesmo sem o banco configurado, e nada é registrado.
  const leituraLoja = await lerStatusLojaServidor();
  if (leituraLoja.ok && !leituraLoja.status.aberta) {
    return jsonApi(
      { ok: false, lojaFechada: true, erro: mensagemLojaFechada(leituraLoja.status) },
      { status: 403 }
    );
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !chave) {
    return jsonApi({ ok: false, erro: "Não foi possível registrar o pedido agora." }, { status: 503 });
  }
  const cab = { apikey: chave, Authorization: `Bearer ${chave}` };

  let dados: Record<string, unknown> = {};
  let comprovante: File | null = null;
  try {
    const form = await req.formData();
    const bruto = String(form.get("dados") ?? "{}");
    if (new TextEncoder().encode(bruto).length > DADOS_MAX) {
      return jsonApi({ ok: false, erro: "Dados do pedido muito grandes." }, { status: 413 });
    }
    const parsed: unknown = JSON.parse(bruto);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("formato");
    dados = parsed as Record<string, unknown>;
    const arq = form.get("comprovante");
    if (arq instanceof File && arq.size > 0) comprovante = arq;
    if (new TextEncoder().encode(bruto).length + (comprovante?.size ?? 0) > TOTAL_MAX) {
      return jsonApi({ ok: false, erro: "Dados do pedido muito grandes." }, { status: 413 });
    }
  } catch (e) {
    if (e instanceof Response) throw e;
    return jsonApi({ ok: false, erro: "Dados do pedido inválidos." }, { status: 400 });
  }

  // Idempotência: mesma chave em retry devolve o pedido já registrado,
  // sem consumir cupom de novo nem subir outro comprovante. Antes do
  // SQL de segurança a coluna não existe e a consulta falha — segue normal.
  const chaveIdempotencia = typeof dados.idempotency_key === "string" && dados.idempotency_key
    ? dados.idempotency_key : null;
  if (chaveIdempotencia && !UUID_RE.test(chaveIdempotencia)) {
    return jsonApi({ ok: false, erro: "Dados do pedido inválidos." }, { status: 400 });
  }
  async function buscarPorIdempotencia(): Promise<PedidoExistente | null> {
    if (!chaveIdempotencia) return null;
    try {
      const r = await fetchComTimeout(
        `${url}/rest/v1/pedidos?select=id,codigo,total,comprovante_path&idempotency_key=eq.${chaveIdempotencia}&limit=1`,
        { headers: cab, cache: "no-store" },
        TIMEOUT_LEITURA_MS
      );
      if (!r.ok) return null;
      const linhas = await r.json().catch(() => []);
      return Array.isArray(linhas) ? linhas[0] ?? null : null;
    } catch {
      return null;
    }
  }
  const jaRegistrado = await buscarPorIdempotencia();
  if (jaRegistrado) {
    return jsonApi({
      ok: true, id: jaRegistrado.id ?? null, codigo: jaRegistrado.codigo ?? null,
      total: Number(jaRegistrado.total) || 0,
      comprovante: Boolean(jaRegistrado.comprovante_path), duplicado: true,
    });
  }

  const nome = texto(dados.nome, 200);
  const telefone = texto(dados.telefone, 30);
  const endereco = texto(dados.endereco, 600);
  const observacoes = texto(dados.observacoes, 250);
  // Recebimento só "balcao" (Retirada no balcão) ou "entrega"
  // (Entrega por Uber, endereço obrigatório). Pagamento só Pix —
  // cartão/dinheiro são recusados aqui, não só escondidos na tela.
  const modo = dados.modo === "balcao" || dados.modo === "entrega"
    ? dados.modo : "";
  const forma = dados.forma_pagamento === "pix" ? "pix" : "";
  const detalhe = "";
  const celularValido = validarCelularBR(telefone);
  if (nome.length < 2 || !celularValido.ok || !forma || !modo) {
    return jsonApi({ ok: false, erro: "Confira nome, celular com DDD, forma de recebimento e pagamento no Pix." }, { status: 400 });
  }
  if (modo === "entrega" && endereco.length < 5) {
    return jsonApi({ ok: false, erro: "Informe o endereço de entrega para o Uber." }, { status: 400 });
  }
  const validados = validarItensServidor(dados.itens ?? []);
  if ("erro" in validados) {
    return jsonApi({ ok: false, erro: validados.erro }, { status: 400 });
  }

  // Itens recalculados da fonte (catálogo do código). Item fora do
  // catálogo ou sem opção obrigatória recusa o pedido inteiro abaixo.
  let revalidado;
  try {
    const catalogo = await lerCatalogoServidor();
    revalidado = await revalidarItens(validados.itens, catalogo.produtos);
  } catch {
    return jsonApi(
      { ok: false, erro: "Não foi possível registrar o pedido agora. Tente novamente em instantes." },
      { status: 503 }
    );
  }
  const { itens, removidos, semMinimo } = revalidado;
  // Mínimo obrigatório de grupo de complementos (os mesmos da tela)
  // imposto no servidor, antes de cupom e upload.
  if (semMinimo.length > 0) {
    return jsonApi(
      { ok: false, opcaoObrigatoria: true,
        erro: "Um item está sem opção obrigatória. Abra o item, confira as escolhas e tente novamente." },
      { status: 400 }
    );
  }
  // Item inexistente no catálogo: o servidor recusa o pedido inteiro
  // (antes de cupom e upload), em vez de registrar sem o item em silêncio.
  if (removidos.length > 0) {
    return jsonApi(
      { ok: false, itemIndisponivel: true,
        erro: "Um item do seu carrinho não está mais disponível. Atualize a página, confira o pedido e tente novamente." },
      { status: 400 }
    );
  }
  if (itens.length === 0) {
    return jsonApi({ ok: false, erro: "Seu carrinho está vazio." }, { status: 400 });
  }
  const subtotal = Math.round(
    itens.reduce((s, i) => s + (i.preco !== null ? i.preco * i.quantidade : 0), 0) * 100
  ) / 100;
  // Sem taxa no site: o valor do Uber é combinado pelo WhatsApp.
  const taxa = 0;

  // Cupom: confere aqui e consome um uso de forma atômica no registro.
  // Código com curinga não casa com outro cupom (ilike escapado) e tipo
  // inválido é recusado, nunca tratado como reais.
  let desconto = 0;
  let cupomCodigo: string | null = null;
  const codigoCupom = texto(dados.cupom_codigo, 40);
  if (codigoCupom) {
    if (!/^[A-Za-z0-9_-]{1,40}$/.test(codigoCupom)) {
      return jsonApi({ ok: false, cupomInvalido: true, erro: "O cupom não está mais valendo para este pedido." });
    }
    let cupom: { codigo: string; tipo: string; valor: number; minimo: number; ativo: boolean } | null = null;
    try {
      const r = await fetchComTimeout(
        `${url}/rest/v1/cupons?select=codigo,tipo,valor,minimo,ativo&codigo=ilike.${encodeURIComponent(escaparIlike(codigoCupom))}&limit=1`,
        { headers: cab, cache: "no-store" },
        TIMEOUT_LEITURA_MS
      );
      if (!r.ok) throw new Error(`cupons ${r.status}`);
      const linhas = await r.json().catch(() => null);
      if (!Array.isArray(linhas)) throw new Error("cupons resposta inválida");
      cupom = linhas[0] ?? null;
    } catch {
      // Timeout/falha de leitura não é cupom inválido: erro genérico.
      return jsonApi(
        { ok: false, erro: "Não foi possível registrar o pedido agora. Tente novamente em instantes." },
        { status: 503 }
      );
    }
    const valorCupom = Number(cupom?.valor);
    if (
      !cupom || !cupom.ativo ||
      (cupom.tipo !== "reais" && cupom.tipo !== "porcentagem") ||
      !Number.isFinite(valorCupom) || valorCupom <= 0 ||
      (cupom.tipo === "porcentagem" && valorCupom > 100) ||
      subtotal < Math.max(0, Number(cupom.minimo) || 0)
    ) {
      return jsonApi({ ok: false, cupomInvalido: true, erro: "O cupom não está mais valendo para este pedido." });
    }
    desconto = descontoDoCupom(cupom.tipo, valorCupom, subtotal);
    const esperado = Number(dados.desconto_esperado);
    if (Number.isFinite(esperado) && Math.abs(esperado - desconto) > 0.001) {
      return jsonApi({ ok: false, cupomInvalido: true, desconto, erro: "O desconto do cupom foi atualizado." });
    }
    cupomCodigo = cupom.codigo;
  }

  // Pedido mínimo da loja em produtos (depois do cupom), para
  // retirada E Uber: abaixo disso não registra — recusado aqui mesmo
  // se o navegador for alterado, antes de consumir cupom ou subir arquivo.
  if (subtotal - desconto < MINIMO_PEDIDO - 0.001) {
    const falta = Math.round((MINIMO_PEDIDO - (subtotal - desconto)) * 100) / 100;
    return jsonApi(
      { ok: false, minimoBloqueado: true, entregaBloqueada: true,
        erro: `O pedido mínimo da loja é ${formatarMoeda(MINIMO_PEDIDO)} em produtos. Faltam ${formatarMoeda(falta)} para finalizar.` },
      { status: 400 }
    );
  }

  // Cliente logado: sessão do cookie conferida no servidor; visitante
  // registra sem conta (usuario_id nulo). Comprar não exige conta.
  const clienteLogado = await clienteDaRequisicao(req).catch(() => null);
  const usuarioId: string | null = clienteLogado?.id ?? null;

  // Comprovante do Pix: bucket privado, caminho aleatório. O tipo real
  // vem dos magic bytes; divergência com o tipo declarado é recusada e
  // extensão/content-type gravados são os do arquivo de verdade.
  let comprovantePath: string | null = null;
  let comprovanteHash: string | null = null;
  if (comprovante && forma === "pix") {
    if (comprovante.size > COMPROVANTE_MAX) {
      return jsonApi({ ok: false, erro: "O comprovante passa de 5 MB. Envie um arquivo menor." }, { status: 400 });
    }
    const brutos = new Uint8Array(await comprovante.arrayBuffer());
    const real = detectarArquivo(brutos);
    if (!real || real.mime !== comprovante.type) {
      return jsonApi({ ok: false, erro: "O comprovante precisa ser imagem (JPG, PNG ou WebP) ou PDF." }, { status: 400 });
    }
    // Imagem vai sem metadados (EXIF/GPS, XMP, comentários): só os dados
    // da imagem são gravados, sem recomprimir. Estrutura que não dá
    // para conferir é recusada em vez de gravar com metadados. PDF segue
    // como está. O hash é do arquivo já limpo (o que fica gravado).
    let bytes = brutos;
    if (real.mime !== "application/pdf") {
      const limpos = removerMetadadosImagem(brutos, real.mime);
      if (!limpos) {
        return jsonApi({ ok: false, erro: "O comprovante precisa ser imagem (JPG, PNG ou WebP) ou PDF." }, { status: 400 });
      }
      bytes = limpos;
    }
    comprovantePath = `${new Date().toISOString().slice(0, 10)}/${randomUUID()}.${real.ext}`;
    try {
      const r = await fetchComTimeout(`${url}/storage/v1/object/comprovantes/${comprovantePath}`, {
        method: "POST",
        headers: { ...cab, "content-type": real.mime },
        body: bytes,
      }, TIMEOUT_UPLOAD_MS);
      if (!r.ok) throw new Error(`storage ${r.status}`);
      comprovanteHash = sha256Hex(bytes);
    } catch (e) {
      console.error("pedido: falha ao subir comprovante", e instanceof Error ? e.message : "erro");
      comprovantePath = null; // pedido segue; cliente anexa no WhatsApp
      comprovanteHash = null;
    }
  }

  async function apagarUploadOrfao() {
    if (!comprovantePath) return;
    await fetchComTimeout(`${url}/storage/v1/object/comprovantes/${comprovantePath}`, {
      method: "DELETE", headers: cab,
    }, TIMEOUT_ESCRITA_MS).catch(() => undefined);
    comprovantePath = null;
    comprovanteHash = null;
  }

  // Estorno do uso do cupom quando o pedido não grava depois do
  // consumo (lib/cupom-servidor: RPC do SQL 011 ou decremento
  // condicional antes dele, com timeout).
  async function estornarCupom() {
    if (!cupomCodigo) return;
    const ok = await estornarUsoCupom(
      { url: url!, chave: chave! }, cupomCodigo, identidadeCupom
    );
    if (!ok) console.error("pedido: não foi possível estornar o cupom");
  }

  // Identidade para o limite de cupom por cliente (009): hash do
  // número informado (vale logado ou visitante), nunca o número cru.
  const identidadeCupom = hashIdentidadeCliente(
    `tel:${celularValido.ok ? celularValido.nacional : telefone.replace(/\D/g, "")}`
  );
  let cupomConsumido = false;
  if (cupomCodigo) {
    const consumo = await consumirUsoCupom({ url, chave }, cupomCodigo, identidadeCupom);
    if (consumo === "erro") {
      // Timeout/falha ao consumir: não registra pedido sem saber se o
      // uso foi contado; erro genérico para tentar de novo.
      await apagarUploadOrfao();
      return jsonApi(
        { ok: false, erro: "Não foi possível registrar o pedido agora. Tente novamente em instantes." },
        { status: 503 }
      );
    }
    cupomConsumido = consumo === "ok";
    if (!cupomConsumido) {
      await apagarUploadOrfao();
      return jsonApi({
        ok: false, cupomInvalido: true,
        erro: consumo === "limite_cliente"
          ? "Esse cupom já foi usado neste número o máximo de vezes permitido."
          : "Esse cupom já atingiu o limite de usos.",
      });
    }
  }

  const total = Math.round((Math.max(0, subtotal - desconto) + taxa) * 100) / 100;
  const corpoPedido: Record<string, unknown> = {
    usuario_id: usuarioId,
    nome, telefone, endereco, observacoes,
    modo_entrega: modo, forma_pagamento: forma, pagamento_detalhe: detalhe || null,
    cupom_codigo: cupomCodigo, desconto, subtotal, taxa_entrega: taxa, total,
    comprovante_path: comprovantePath, status: "em_analise",
    itens: itens.map((i) => ({
      slug: i.slug, nome: i.nome, quantidade: i.quantidade, preco: i.preco,
      montagem: i.montagem ?? [], obs: i.obs ?? "",
    })),
  };
  // Colunas que podem ainda não existir (SQL não rodado): cada
  // uma sai do insert se o banco disser que ela não existe, sem quebrar.
  const opcionais: Record<string, unknown> = { codigo: gerarCodigo() };
  if (chaveIdempotencia) opcionais.idempotency_key = chaveIdempotencia;
  if (comprovanteHash) opcionais.comprovante_hash = comprovanteHash;

  // Endereço salvo do cliente logado (supabase/005): guarda o endereço de
  // entrega na conta para aparecer no próximo checkout. Melhor esforço:
  // antes do SQL a tabela não existe e o pedido segue sem salvar nada.
  async function salvarEnderecoNaConta() {
    if (!usuarioId || modo !== "entrega") return;
    const bruto = dados.endereco_estruturado;
    const campos = bruto && typeof bruto === "object" && !Array.isArray(bruto)
      ? bruto as Record<string, unknown> : {};
    const linha = {
      usuario_id: usuarioId,
      rotulo: texto(campos.rotulo, 60),
      rua: texto(campos.rua, 500),
      numero: texto(campos.numero, 20),
      complemento: texto(campos.complemento, 200),
      bairro: texto(campos.bairro, 120),
      cidade: texto(campos.cidade, 120),
      referencia: texto(campos.referencia, 250),
      texto: endereco.slice(0, 600),
    };
    if (linha.texto.length < 5) return;
    try {
      await fetchComTimeout(
        `${url}/rest/v1/enderecos_clientes?on_conflict=usuario_id,texto`,
        {
          method: "POST",
          headers: {
            ...cab, "content-type": "application/json",
            Prefer: "resolution=merge-duplicates,return=minimal",
          },
          body: JSON.stringify(linha),
          cache: "no-store",
        },
        TIMEOUT_ESCRITA_MS
      );
    } catch { /* endereço não salvo desta vez; pedido não é afetado */ }
  }

  async function inserir() {
    const r = await fetchComTimeout(`${url}/rest/v1/pedidos`, {
      method: "POST",
      headers: { ...cab, "content-type": "application/json", Prefer: "return=representation" },
      body: JSON.stringify({ ...corpoPedido, ...opcionais }),
      cache: "no-store",
    }, TIMEOUT_ESCRITA_MS);
    const dados = await r.json().catch(() => null);
    return { ok: r.ok, status: r.status, dados };
  }

  try {
    let resultado = await inserir();
    for (let tentativa = 0; !resultado.ok && tentativa < 6; tentativa++) {
      const d = resultado.dados as { message?: string; details?: string; code?: string } | null;
      const msg = `${d?.message ?? ""} ${d?.details ?? ""}`;
      const codigoErro = String(d?.code ?? "");
      const colunaAusente = ["codigo", "idempotency_key", "comprovante_hash"].find(
        (c) => c in opcionais && msg.includes(c) &&
          (codigoErro === "PGRST204" || /column|schema cache/i.test(msg))
      );
      if (colunaAusente) {
        delete opcionais[colunaAusente];
        resultado = await inserir();
        continue;
      }
      if (codigoErro === "23505" || /duplicate|unique/i.test(msg)) {
        // Conflito de idempotência: outra tentativa já gravou este pedido.
        // Devolve o existente e desfaz o consumo/upload desta tentativa.
        const existente = await buscarPorIdempotencia();
        if (existente) {
          if (cupomConsumido) await estornarCupom();
          await apagarUploadOrfao();
          return jsonApi({
            ok: true, id: existente.id ?? null, codigo: existente.codigo ?? null,
            total: Number(existente.total) || total,
            comprovante: Boolean(existente.comprovante_path), duplicado: true,
          });
        }
        // Colisão do código curto: gera outro e tenta de novo.
        if ("codigo" in opcionais) {
          opcionais.codigo = gerarCodigo();
          resultado = await inserir();
          continue;
        }
      }
      break;
    }
    if (!resultado.ok) {
      const d = resultado.dados as { code?: string } | null;
      console.error("pedido: falha ao registrar", resultado.status, d?.code ?? "");
      if (cupomConsumido) await estornarCupom();
      await apagarUploadOrfao();
      return jsonApi(
        { ok: false, erro: "Não foi possível registrar o pedido agora." },
        { status: 502 }
      );
    }
    const linha = (Array.isArray(resultado.dados) ? resultado.dados[0] : null) as
      { id?: string; codigo?: string | null } | null;
    await salvarEnderecoNaConta();
    return jsonApi({
      ok: true, id: linha?.id ?? null,
      codigo: linha?.codigo ?? (typeof opcionais.codigo === "string" ? opcionais.codigo : null),
      total, comprovante: Boolean(comprovantePath),
    });
  } catch (e) {
    console.error("pedido: falha ao registrar", e instanceof Error ? e.message : "erro");
    if (cupomConsumido) await estornarCupom();
    await apagarUploadOrfao();
    return jsonApi(
      { ok: false, erro: "Não foi possível registrar o pedido agora." },
      { status: 502 }
    );
  }
}
