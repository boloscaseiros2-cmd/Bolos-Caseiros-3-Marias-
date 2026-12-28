import { loja } from "@/config/loja";

// Regras de recebimento e pagamento da Bolos Caseiros 3 Marias.
// Valores da loja (pedido mínimo, Pix, bairros, cidade, endereço de
// retirada) vêm da config central em src/config/loja.ts.
//
// Pagamento: SOMENTE Pix. Recebimento: SOMENTE "Retirada no balcão"
// ou "Entrega por Uber" — o valor do Uber é combinado pelo WhatsApp,
// não há frete/taxa no site (taxa sempre 0, sem integração com a Uber).
export const TAXA_ENTREGA = 0;
// Pedido mínimo da loja, em produtos (depois do cupom): abaixo disso
// não finaliza, nem retirada nem Uber. Vale na tela e no servidor.
export const MINIMO_PEDIDO = loja.pedidoMinimoEntrega;
// Nome antigo mantido só para compatibilidade de import.
export const MINIMO_ENTREGA = MINIMO_PEDIDO;
export const LIMITE_OBSERVACAO = 250;
export const LIMITE_RUA = 500;
export const LIMITE_NUMERO = 20;
export const LIMITE_REFERENCIA = 250;

export const PIX = loja.pix;
// Chave Pix ainda não fornecida (config vazia): a tela NÃO mostra chave
// nem botão copiar — as orientações vão na confirmação pelo WhatsApp.
// Quando a chave for preenchida na config, o bloco de copiar chave +
// comprovante volta a aparecer sozinho.
export const PIX_CONFIGURADO = PIX.chave.trim().length > 0;

export type ModoEntrega = "entrega" | "balcao" | "novo-endereco";
export type FormaPagamento = "pix";

export const MODOS_ENTREGA: { valor: ModoEntrega; rotulo: string; detalhe: string }[] = [
  { valor: "balcao", rotulo: "Retirada no balcão", detalhe: loja.endereco },
  {
    valor: "novo-endereco",
    rotulo: "Entrega por Uber",
    detalhe: "Informe o endereço de entrega. O valor do Uber é combinado pelo WhatsApp.",
  },
];

export const FORMAS_PAGAMENTO: { valor: FormaPagamento; rotulo: string }[] = [
  { valor: "pix", rotulo: "PIX" },
];

// Bairros atendidos (config). Lista vazia = cliente digita o bairro.
export const BAIRROS: readonly string[] = loja.bairrosAtendidos;

export const CIDADE_PADRAO = loja.cidadePadrao;

export function taxaDoModo(_modo: ModoEntrega): number {
  // Sem taxa no site: retirada não paga nada e o Uber é combinado
  // pelo WhatsApp, fora deste total.
  return 0;
}

export function formatarMoeda(v: number): string {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
