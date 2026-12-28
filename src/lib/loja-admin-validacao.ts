// Validação pura dos pedidos e cupons da loja (fase C) e leitura
// defensiva das linhas do banco. Sem imports de servidor: roda igual
// nas rotas admin, no navegador e no script de testes
// (scripts/testar-pedidos-cupons.mjs). Nada aqui inventa dado: valor
// estranho é recusado (escrita) ou descartado (leitura).

import type { StatusPedido } from "@/lib/pedidos";

// Mesma lista do check da tabela pedidos (supabase/003_pedidos.sql).
export const STATUS_PEDIDO: StatusPedido[] = [
  "em_analise", "aprovado", "negado", "preparando",
  "entregue", "finalizado", "cancelado", "reembolsado",
];

// Rótulo curto para a dona na página de pedidos da loja.
export const ROTULO_STATUS_LOJA: Record<StatusPedido, string> = {
  em_analise: "Em análise",
  aprovado: "Aprovado",
  negado: "Negado",
  preparando: "Preparando",
  entregue: "Entregue",
  finalizado: "Finalizado",
  cancelado: "Cancelado",
  reembolsado: "Reembolsado",
};

export function statusPedidoValido(valor: unknown): valor is StatusPedido {
  return typeof valor === "string"
    && (STATUS_PEDIDO as string[]).includes(valor);
}

export type MudancaStatus = { id: string; status: StatusPedido };

export type ValidacaoStatus =
  | { ok: true; mudanca: MudancaStatus }
  | { ok: false; erro: string };

// Corpo do PATCH /api/admin/pedidos: id do pedido + status novo,
// conferidos campo a campo. Status fora da lista do banco é recusado
// aqui, antes de qualquer escrita.
export function validarMudancaStatus(
  corpo: Record<string, unknown>
): ValidacaoStatus {
  const id = typeof corpo.id === "string" ? corpo.id.trim() : "";
  if (!/^[A-Za-z0-9-]{1,64}$/.test(id)) {
    return { ok: false, erro: "Pedido inválido. Atualize a página e tente de novo." };
  }
  if (!statusPedidoValido(corpo.status)) {
    return { ok: false, erro: "Escolha um status válido para o pedido." };
  }
  return { ok: true, mudanca: { id, status: corpo.status } };
}

// --- Cupons -----------------------------------------------------------

export const CODIGO_CUPOM_RE = /^[A-Za-z0-9_-]{1,40}$/;
export const VALOR_CUPOM_MAX = 100_000;
export const LIMITE_USOS_MAX = 1_000_000;

export type TipoCupom = "reais" | "porcentagem";

export type CupomNovo = {
  codigo: string;
  tipo: TipoCupom;
  valor: number;
  minimo: number;
  limiteUsos: number | null;
  ativo: boolean;
};

export type CupomEditado = {
  id: number;
  ativo?: boolean;
  valor?: number;
  minimo?: number;
  /** null = tirar o limite (sem limite de usos). */
  limiteUsos?: number | null;
};

function numeroValido(valor: unknown): valor is number {
  return typeof valor === "number" && Number.isFinite(valor);
}

// Dinheiro/porcentagem com no máximo 2 casas, como as colunas
// numeric(10,2) do banco — 10.999 é recusado, nunca arredondado.
function duasCasas(valor: number): boolean {
  return Math.abs(Math.round(valor * 100) - valor * 100) < 1e-9;
}

function conferirValor(
  valor: unknown, tipo: TipoCupom
): { ok: true; valor: number } | { ok: false; erro: string } {
  if (!numeroValido(valor) || valor <= 0 || valor > VALOR_CUPOM_MAX || !duasCasas(valor)) {
    return { ok: false, erro: "Informe um valor de desconto válido, maior que zero." };
  }
  if (tipo === "porcentagem" && valor > 100) {
    return { ok: false, erro: "Cupom de porcentagem vai no máximo até 100%." };
  }
  return { ok: true, valor };
}

function conferirMinimo(
  minimo: unknown
): { ok: true; minimo: number } | { ok: false; erro: string } {
  if (minimo === undefined || minimo === null) return { ok: true, minimo: 0 };
  if (!numeroValido(minimo) || minimo < 0 || minimo > VALOR_CUPOM_MAX || !duasCasas(minimo)) {
    return { ok: false, erro: "O pedido mínimo precisa ser um valor válido, de zero para cima." };
  }
  return { ok: true, minimo };
}

function conferirLimite(
  limite: unknown
): { ok: true; limiteUsos: number | null } | { ok: false; erro: string } {
  if (limite === undefined || limite === null || limite === "") {
    return { ok: true, limiteUsos: null };
  }
  if (!numeroValido(limite) || !Number.isInteger(limite)
    || limite <= 0 || limite > LIMITE_USOS_MAX) {
    return { ok: false, erro: "O limite de usos precisa ser um número inteiro maior que zero, ou ficar vazio para não ter limite." };
  }
  return { ok: true, limiteUsos: limite };
}

export type ValidacaoCupomNovo =
  | { ok: true; cupom: CupomNovo }
  | { ok: false; erro: string };

// Corpo do POST /api/admin/cupons conferido campo a campo. O código
// guarda a grafia que a dona digitou; a unicidade sem diferenciar
// maiúsculas é do índice do banco (lower(codigo)) + conferência no
// servidor antes de gravar.
export function validarCupomNovo(
  corpo: Record<string, unknown>
): ValidacaoCupomNovo {
  const codigo = typeof corpo.codigo === "string" ? corpo.codigo.trim() : "";
  if (!CODIGO_CUPOM_RE.test(codigo)) {
    return { ok: false, erro: "O código do cupom precisa ter de 1 a 40 letras, números, hífen ou underline, sem espaços." };
  }
  if (corpo.tipo !== "reais" && corpo.tipo !== "porcentagem") {
    return { ok: false, erro: "Escolha se o desconto é em reais ou em porcentagem." };
  }
  const valor = conferirValor(corpo.valor, corpo.tipo);
  if (!valor.ok) return valor;
  const minimo = conferirMinimo(corpo.minimo);
  if (!minimo.ok) return minimo;
  const limite = conferirLimite(corpo.limiteUsos);
  if (!limite.ok) return limite;
  if (corpo.ativo !== undefined && typeof corpo.ativo !== "boolean") {
    return { ok: false, erro: "Cupom inválido. Confira os campos e tente de novo." };
  }
  return {
    ok: true,
    cupom: {
      codigo,
      tipo: corpo.tipo,
      valor: valor.valor,
      minimo: minimo.minimo,
      limiteUsos: limite.limiteUsos,
      ativo: corpo.ativo !== false,
    },
  };
}

export type ValidacaoCupomEditado =
  | { ok: true; cupom: CupomEditado }
  | { ok: false; erro: string };

// Corpo do PATCH /api/admin/cupons: pausar/reativar e/ou editar
// valor, mínimo e limite de um cupom que já existe. O tipo não muda
// (para trocar o tipo, pause este e crie outro); `tipoExistente`
// vem da linha do banco e é o que barra porcentagem acima de 100
// também na edição.
export function validarCupomEditado(
  corpo: Record<string, unknown>,
  tipoExistente?: TipoCupom
): ValidacaoCupomEditado {
  const id = corpo.id;
  if (!numeroValido(id) || !Number.isInteger(id) || id <= 0) {
    return { ok: false, erro: "Cupom inválido. Atualize a página e tente de novo." };
  }
  const cupom: CupomEditado = { id };
  if (corpo.ativo !== undefined) {
    if (typeof corpo.ativo !== "boolean") {
      return { ok: false, erro: "Cupom inválido. Confira os campos e tente de novo." };
    }
    cupom.ativo = corpo.ativo;
  }
  if (corpo.valor !== undefined) {
    const valor = conferirValor(corpo.valor, tipoExistente ?? "reais");
    if (!valor.ok) return valor;
    cupom.valor = valor.valor;
  }
  if (corpo.minimo !== undefined) {
    const minimo = conferirMinimo(corpo.minimo);
    if (!minimo.ok) return minimo;
    cupom.minimo = minimo.minimo;
  }
  if (corpo.limiteUsos !== undefined) {
    const limite = conferirLimite(corpo.limiteUsos);
    if (!limite.ok) return limite;
    cupom.limiteUsos = limite.limiteUsos;
  }
  if (cupom.ativo === undefined && cupom.valor === undefined
    && cupom.minimo === undefined && cupom.limiteUsos === undefined) {
    return { ok: false, erro: "Nada para mudar neste cupom." };
  }
  return { ok: true, cupom };
}

// --- Leitura defensiva das linhas do banco ----------------------------

export type ItemPedidoLoja = {
  nome: string;
  quantidade: number;
  preco: number | null;
  montagem: string[];
  obs: string;
};

export type PedidoLoja = {
  id: string;
  codigo: string | null;
  nome: string | null;
  telefone: string | null;
  endereco: string | null;
  observacoes: string | null;
  modoEntrega: string | null;
  formaPagamento: string | null;
  cupomCodigo: string | null;
  desconto: number;
  subtotal: number;
  taxaEntrega: number;
  total: number;
  status: string;
  itens: ItemPedidoLoja[];
  /** Só o sim/não: o caminho do comprovante (bucket privado) nunca sai do servidor. */
  comprovanteEnviado: boolean;
  criadoEm: string;
};

export type CupomLoja = {
  id: number;
  codigo: string;
  tipo: TipoCupom;
  valor: number;
  minimo: number;
  limiteUsos: number | null;
  usos: number;
  ativo: boolean;
};

function textoOuNull(valor: unknown, max = 500): string | null {
  if (typeof valor !== "string") return null;
  const texto = valor.trim().slice(0, max);
  return texto || null;
}

function numeroOuZero(valor: unknown): number {
  const n = Number(valor);
  return Number.isFinite(n) ? n : 0;
}

function itensDaLinha(bruto: unknown): ItemPedidoLoja[] {
  if (!Array.isArray(bruto)) return [];
  const itens: ItemPedidoLoja[] = [];
  for (const item of bruto.slice(0, 100)) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const x = item as Record<string, unknown>;
    const nome = textoOuNull(x.nome, 160);
    if (!nome) continue;
    const qtd = Math.floor(Number(x.quantidade));
    const preco = Number(x.preco);
    itens.push({
      nome,
      quantidade: Number.isFinite(qtd) ? Math.min(999, Math.max(1, qtd)) : 1,
      preco: x.preco === null || x.preco === undefined || !Number.isFinite(preco)
        ? null : preco,
      montagem: Array.isArray(x.montagem)
        ? x.montagem.filter((m): m is string => typeof m === "string")
            .map((m) => m.slice(0, 120)).slice(0, 50)
        : [],
      obs: textoOuNull(x.obs, 300) ?? "",
    });
  }
  return itens;
}

// Linha de pedidos conferida campo a campo para a página da dona.
// Sem id, a linha não entra (não daria para mudar o status dela).
export function pedidoLojaDaLinha(linha: unknown): PedidoLoja | null {
  if (!linha || typeof linha !== "object" || Array.isArray(linha)) return null;
  const x = linha as Record<string, unknown>;
  const id = textoOuNull(x.id, 64);
  if (!id) return null;
  return {
    id,
    codigo: textoOuNull(x.codigo, 40),
    nome: textoOuNull(x.nome, 160),
    telefone: textoOuNull(x.telefone, 40),
    endereco: textoOuNull(x.endereco, 500),
    observacoes: textoOuNull(x.observacoes, 1000),
    modoEntrega: textoOuNull(x.modo_entrega, 40),
    formaPagamento: textoOuNull(x.forma_pagamento, 40),
    cupomCodigo: textoOuNull(x.cupom_codigo, 40),
    desconto: numeroOuZero(x.desconto),
    subtotal: numeroOuZero(x.subtotal),
    taxaEntrega: numeroOuZero(x.taxa_entrega),
    total: numeroOuZero(x.total),
    status: textoOuNull(x.status, 40) ?? "em_analise",
    itens: itensDaLinha(x.itens),
    comprovanteEnviado: Boolean(textoOuNull(x.comprovante_path, 500)),
    criadoEm: textoOuNull(x.criado_em, 60) ?? "",
  };
}

export function cupomLojaDaLinha(linha: unknown): CupomLoja | null {
  if (!linha || typeof linha !== "object" || Array.isArray(linha)) return null;
  const x = linha as Record<string, unknown>;
  const id = Number(x.id);
  const codigo = textoOuNull(x.codigo, 40);
  if (!Number.isInteger(id) || id <= 0 || !codigo) return null;
  if (x.tipo !== "reais" && x.tipo !== "porcentagem") return null;
  const limite = x.limite_usos === null || x.limite_usos === undefined
    ? null : Math.floor(Number(x.limite_usos));
  return {
    id,
    codigo,
    tipo: x.tipo,
    valor: numeroOuZero(x.valor),
    minimo: numeroOuZero(x.minimo),
    limiteUsos: limite !== null && Number.isFinite(limite) && limite > 0
      ? limite : null,
    usos: Math.max(0, Math.floor(numeroOuZero(x.usos))),
    ativo: x.ativo === true,
  };
}
