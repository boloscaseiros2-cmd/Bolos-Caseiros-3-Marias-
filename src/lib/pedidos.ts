// Pedidos registrados pelo site (tabela pedidos, supabase/003_pedidos.sql).
// O pedido nasce 'em_analise'; a dona muda o status dentro da
// própria loja, em /pedidos-da-loja (fase C, só admin logada, sem
// painel — /admin continua não existindo):
// em_analise -> aprovado/negado -> preparando -> entregue -> finalizado
// (avaliação do cliente só libera em 'finalizado'), ou cancelado/reembolsado.

export type StatusPedido =
  | "em_analise" | "aprovado" | "negado" | "preparando"
  | "entregue" | "finalizado" | "cancelado" | "reembolsado";

// Texto amigável para o cliente em "Meus pedidos".
export const STATUS_CLIENTE: Record<string, string> = {
  em_analise: "Pedido concluído — aguardando a loja confirmar",
  recebido: "Pedido concluído — aguardando a loja confirmar",
  aprovado: "Aprovado pela loja",
  negado: "Não foi aprovado — fale com a loja no WhatsApp",
  preparando: "Em preparo",
  entregue: "Entregue",
  finalizado: "Finalizado",
  cancelado: "Cancelado",
  reembolsado: "Reembolsado — fale com a loja no WhatsApp se precisar",
};

export type ItemPedido = {
  slug?: string;
  nome: string;
  quantidade: number;
  preco: number | null;
  montagem?: string[];
  obs?: string;
};

export type Pedido = {
  id: string;
  codigo?: string | null; // ID curto do pedido (ex.: PED-AB12CD)
  nome: string | null;
  telefone: string | null;
  endereco: string | null;
  observacoes: string | null;
  modo_entrega: string | null;
  forma_pagamento: string | null; // pix | cartao | dinheiro
  pagamento_detalhe: string | null;
  cupom_codigo: string | null;
  desconto: number;
  subtotal: number;
  taxa_entrega: number;
  total: number;
  status: string;
  itens: ItemPedido[];
  comprovante_path: string | null;
  criado_em: string;
};
