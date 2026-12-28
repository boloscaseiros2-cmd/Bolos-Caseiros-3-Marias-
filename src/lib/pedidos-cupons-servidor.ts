import {
  cabecalhosServidor, supabaseServidor,
} from "@/lib/conta-servidor";
import {
  fetchComTimeout, TIMEOUT_ESCRITA_MS, TIMEOUT_LEITURA_MS,
} from "@/lib/fetch-timeout";
import {
  cupomLojaDaLinha, pedidoLojaDaLinha,
  type CupomEditado, type CupomLoja, type CupomNovo,
  type MudancaStatus, type PedidoLoja,
} from "@/lib/loja-admin-validacao";
import { escaparIlike } from "@/lib/servidor-seguranca";

// Pedidos e cupons da loja dentro da própria loja (fase C), sem
// painel: as tabelas pedidos (supabase/003_pedidos.sql) e cupons
// (supabase/004_cupons.sql) são lidas/escritas SOMENTE pelo servidor
// com a service_role (RLS ligado, sem policy pública), e só depois
// da guarda de admin das rotas /api/admin/*.
//
// Degradação total, igual às fases A/B: sem Supabase ou sem a tabela
// (SQL ainda não rodado no projeto certo), a lista volta vazia com
// liberado=false e salvar responde o recado amigável — nunca detalhe
// técnico, nunca dado para quem não é admin. O comprovante do Pix
// fica no bucket privado: daqui sai só "comprovante enviado", sem
// caminho nem link. O consumo de cupom continua atômico na RPC
// consumir_cupom, chamada só ao registrar pedido (/api/pedido).

const PEDIDOS_LIMITE = 100;
const CUPONS_LIMITE = 200;

const CAMPOS_PEDIDO =
  "id,codigo,nome,telefone,endereco,observacoes,modo_entrega,"
  + "forma_pagamento,cupom_codigo,desconto,subtotal,taxa_entrega,"
  + "itens,total,status,comprovante_path,criado_em";
const CAMPOS_CUPOM = "id,codigo,tipo,valor,minimo,limite_usos,usos,ativo";

export type ListaPedidosLoja = { liberado: boolean; pedidos: PedidoLoja[] };
export type ListaCuponsLoja = { liberado: boolean; cupons: CupomLoja[] };

export async function listarPedidosLoja(): Promise<ListaPedidosLoja> {
  const sb = supabaseServidor();
  if (!sb) return { liberado: false, pedidos: [] };
  try {
    const r = await fetchComTimeout(
      `${sb.url}/rest/v1/pedidos?select=${CAMPOS_PEDIDO}`
        + `&order=criado_em.desc&limit=${PEDIDOS_LIMITE}`,
      { headers: cabecalhosServidor(sb.chave), cache: "no-store" },
      TIMEOUT_LEITURA_MS
    );
    if (!r.ok) return { liberado: false, pedidos: [] };
    const linhas = await r.json().catch(() => null);
    if (!Array.isArray(linhas)) return { liberado: false, pedidos: [] };
    return {
      liberado: true,
      pedidos: linhas
        .map(pedidoLojaDaLinha)
        .filter((p): p is PedidoLoja => p !== null),
    };
  } catch {
    return { liberado: false, pedidos: [] };
  }
}

export type ResultadoStatus =
  | { ok: true; pedido: PedidoLoja }
  | { ok: false; motivo: "nao-encontrado" | "nao-liberado" };

export async function mudarStatusPedidoLoja(
  mudanca: MudancaStatus
): Promise<ResultadoStatus> {
  const sb = supabaseServidor();
  if (!sb) return { ok: false, motivo: "nao-liberado" };
  try {
    const r = await fetchComTimeout(
      `${sb.url}/rest/v1/pedidos?id=eq.${encodeURIComponent(mudanca.id)}`
        + `&select=${CAMPOS_PEDIDO}`,
      {
        method: "PATCH",
        headers: {
          ...cabecalhosServidor(sb.chave),
          "content-type": "application/json",
          Prefer: "return=representation",
        },
        body: JSON.stringify({ status: mudanca.status }),
        cache: "no-store",
      },
      TIMEOUT_ESCRITA_MS
    );
    if (!r.ok) return { ok: false, motivo: "nao-liberado" };
    const linhas = await r.json().catch(() => null);
    const pedido = Array.isArray(linhas) ? pedidoLojaDaLinha(linhas[0]) : null;
    if (!pedido) return { ok: false, motivo: "nao-encontrado" };
    return { ok: true, pedido };
  } catch {
    return { ok: false, motivo: "nao-liberado" };
  }
}

export async function listarCuponsLoja(): Promise<ListaCuponsLoja> {
  const sb = supabaseServidor();
  if (!sb) return { liberado: false, cupons: [] };
  try {
    const r = await fetchComTimeout(
      `${sb.url}/rest/v1/cupons?select=${CAMPOS_CUPOM}`
        + `&order=criado_em.desc&limit=${CUPONS_LIMITE}`,
      { headers: cabecalhosServidor(sb.chave), cache: "no-store" },
      TIMEOUT_LEITURA_MS
    );
    if (!r.ok) return { liberado: false, cupons: [] };
    const linhas = await r.json().catch(() => null);
    if (!Array.isArray(linhas)) return { liberado: false, cupons: [] };
    return {
      liberado: true,
      cupons: linhas
        .map(cupomLojaDaLinha)
        .filter((c): c is CupomLoja => c !== null),
    };
  } catch {
    return { liberado: false, cupons: [] };
  }
}

export type ResultadoCupom =
  | { ok: true; cupom: CupomLoja }
  | { ok: false; motivo: "duplicado" | "nao-encontrado" | "nao-liberado" };

export async function criarCupomLoja(novo: CupomNovo): Promise<ResultadoCupom> {
  const sb = supabaseServidor();
  if (!sb) return { ok: false, motivo: "nao-liberado" };
  try {
    // Duplicado sem diferenciar maiúsculas, com recado amigável: a
    // conferência antes de gravar + o índice único lower(codigo) do
    // banco como rede de segurança (409 vira o mesmo recado).
    const busca = await fetchComTimeout(
      `${sb.url}/rest/v1/cupons?select=id`
        + `&codigo=ilike.${encodeURIComponent(escaparIlike(novo.codigo))}&limit=1`,
      { headers: cabecalhosServidor(sb.chave), cache: "no-store" },
      TIMEOUT_LEITURA_MS
    );
    if (!busca.ok) return { ok: false, motivo: "nao-liberado" };
    const existentes = await busca.json().catch(() => null);
    if (!Array.isArray(existentes)) return { ok: false, motivo: "nao-liberado" };
    if (existentes.length > 0) return { ok: false, motivo: "duplicado" };

    const r = await fetchComTimeout(
      `${sb.url}/rest/v1/cupons?select=${CAMPOS_CUPOM}`,
      {
        method: "POST",
        headers: {
          ...cabecalhosServidor(sb.chave),
          "content-type": "application/json",
          Prefer: "return=representation",
        },
        body: JSON.stringify({
          codigo: novo.codigo,
          tipo: novo.tipo,
          valor: novo.valor,
          minimo: novo.minimo,
          limite_usos: novo.limiteUsos,
          ativo: novo.ativo,
        }),
        cache: "no-store",
      },
      TIMEOUT_ESCRITA_MS
    );
    if (r.status === 409) return { ok: false, motivo: "duplicado" };
    if (!r.ok) return { ok: false, motivo: "nao-liberado" };
    const linhas = await r.json().catch(() => null);
    const cupom = Array.isArray(linhas) ? cupomLojaDaLinha(linhas[0]) : null;
    if (!cupom) return { ok: false, motivo: "nao-liberado" };
    return { ok: true, cupom };
  } catch {
    return { ok: false, motivo: "nao-liberado" };
  }
}

// Cupom atual pelo id: a rota de edição precisa do tipo gravado para
// barrar porcentagem acima de 100 também ao editar o valor.
export async function buscarCupomLoja(id: number): Promise<CupomLoja | null> {
  const sb = supabaseServidor();
  if (!sb) return null;
  try {
    const r = await fetchComTimeout(
      `${sb.url}/rest/v1/cupons?select=${CAMPOS_CUPOM}&id=eq.${id}&limit=1`,
      { headers: cabecalhosServidor(sb.chave), cache: "no-store" },
      TIMEOUT_LEITURA_MS
    );
    if (!r.ok) return null;
    const linhas = await r.json().catch(() => null);
    return Array.isArray(linhas) ? cupomLojaDaLinha(linhas[0]) : null;
  } catch {
    return null;
  }
}

export async function editarCupomLoja(
  editado: CupomEditado
): Promise<ResultadoCupom> {
  const sb = supabaseServidor();
  if (!sb) return { ok: false, motivo: "nao-liberado" };
  const campos: Record<string, unknown> = {};
  if (editado.ativo !== undefined) campos.ativo = editado.ativo;
  if (editado.valor !== undefined) campos.valor = editado.valor;
  if (editado.minimo !== undefined) campos.minimo = editado.minimo;
  if (editado.limiteUsos !== undefined) campos.limite_usos = editado.limiteUsos;
  try {
    const r = await fetchComTimeout(
      `${sb.url}/rest/v1/cupons?id=eq.${editado.id}&select=${CAMPOS_CUPOM}`,
      {
        method: "PATCH",
        headers: {
          ...cabecalhosServidor(sb.chave),
          "content-type": "application/json",
          Prefer: "return=representation",
        },
        body: JSON.stringify(campos),
        cache: "no-store",
      },
      TIMEOUT_ESCRITA_MS
    );
    if (!r.ok) return { ok: false, motivo: "nao-liberado" };
    const linhas = await r.json().catch(() => null);
    const cupom = Array.isArray(linhas) ? cupomLojaDaLinha(linhas[0]) : null;
    if (!cupom) return { ok: false, motivo: "nao-encontrado" };
    return { ok: true, cupom };
  } catch {
    return { ok: false, motivo: "nao-liberado" };
  }
}
