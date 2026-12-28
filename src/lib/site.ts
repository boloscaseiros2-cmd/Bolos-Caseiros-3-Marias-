import { loja } from "@/config/loja";
import { gruposDe } from "@/data/adicionais";

// Links de WhatsApp da loja (número vem de src/config/loja.ts).
export function linkWhatsApp(mensagem?: string): string {
  const texto =
    mensagem ?? "Olá, gostaria de tirar uma dúvida.";
  return `https://wa.me/${loja.whatsapp}?text=${encodeURIComponent(texto)}`;
}

function moeda(v: number): string {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export type ItemMensagemPedido = {
  slug?: string;
  nome: string;
  quantidade: number;
  preco: number | null;
  montagem?: string[];
  obs?: string;
};

export type DadosPedido = {
  nome: string;
  /** true = Entrega por Uber; false = Retirada no balcão. */
  entrega: boolean;
  /** Endereço de entrega (Uber) ou endereço da loja (retirada). */
  endereco: string;
  observacoes?: string;
  /** Valor dos produtos, antes do desconto do cupom. */
  subtotal: number;
  desconto?: number;
  total: number;
};

// Mensagem do pedido no WhatsApp, no modelo da loja: nome, itens com
// quantidade/opções/preço, subtotal, total, pagamento PIX, forma de
// recebimento e endereço. Campo vazio não entra (sem observações
// vazias, sem desconto zerado). O cliente confere e envia — nada é
// enviado automaticamente. Preço/total do registro continuam
// recalculados no servidor em /api/pedido.
export function linkPedido(
  itens: ItemMensagemPedido[],
  dados: DadosPedido
): string {
  const partes: string[] = [
    "Olá! Tudo bem?",
    "",
    `Meu nome é *${dados.nome.trim()}*.`,
    "",
    "Acabei de realizar um pedido!",
    "",
    "*RESUMO DO PEDIDO*",
  ];
  for (const i of itens) {
    const preco = i.preco !== null ? ` — ${moeda(i.preco * i.quantidade)}` : "";
    partes.push(`• ${i.quantidade}x ${i.nome}${preco}`);
    // Toda variação vai nomeada na mensagem (pedido do Gustavo):
    // tamanho sempre explícito — Pequeno (P) / Grande (G) — e
    // sabor/opção com o nome do grupo. Variação desconhecida não
    // some: entra como "Variação: ...".
    if (i.montagem && i.montagem.length > 0) {
      const grupos = i.slug ? gruposDe(i.slug, "") : [];
      const rotulos = i.montagem.map((nomeOpcao) => {
        const grupo = grupos.find((g) =>
          g.opcoes.some((o) => o.nome === nomeOpcao)
        );
        const ehTamanho =
          grupo?.id === "tamanho" ||
          /^(pequeno|grande|p|g)\b/i.test(nomeOpcao.trim());
        if (ehTamanho) {
          const grande = /^(grande|g)\b/i.test(nomeOpcao.trim());
          const resto = nomeOpcao
            .replace(/^(pequeno|grande|p|g)\s*[-–]?\s*/i, "")
            .trim();
          return `Tamanho: ${grande ? "Grande (G)" : "Pequeno (P)"}${resto ? ` - ${resto}` : ""}`;
        }
        if (grupo) {
          const titulo = grupo.titulo
            .replace(/^escolha (o|a)\s+/i, "")
            .replace(/\s*\(conforme disponibilidade\)/i, "");
          return `${titulo.charAt(0).toUpperCase()}${titulo.slice(1)}: ${nomeOpcao}`;
        }
        return `Variação: ${nomeOpcao}`;
      });
      partes.push(`   ${rotulos.join(" · ")}`);
    }
    if (i.obs?.trim()) partes.push(`   Obs.: ${i.obs.trim()}`);
  }
  partes.push("", `*Subtotal:* ${moeda(dados.subtotal)}`);
  if (dados.desconto && dados.desconto > 0) {
    partes.push(`*Desconto (cupom):* -${moeda(dados.desconto)}`);
  }
  partes.push(`*Total:* ${moeda(dados.total)}`);
  partes.push("", "*FORMA DE PAGAMENTO*", "PIX");
  partes.push(
    "",
    "*FORMA DE RECEBIMENTO*",
    dados.entrega ? "Entrega por Uber" : "Retirada no balcão"
  );
  if (dados.endereco.trim()) partes.push(dados.endereco.trim());
  if (dados.observacoes?.trim()) {
    partes.push("", "*OBSERVAÇÕES:*", dados.observacoes.trim());
  }
  partes.push(
    "",
    dados.entrega
      ? "Aguardo confirmação do meu pedido e as orientações para pagamento Pix e para eu chamar o Uber."
      : "Aguardo a confirmação do meu pedido e as orientações para pagamento via PIX.",
    "",
    "Obrigado!"
  );
  return `https://wa.me/${loja.whatsapp}?text=${encodeURIComponent(partes.join("\n"))}`;
}

// URL pública do site (sitemap/robots/compartilhamento). Vem de
// NEXT_PUBLIC_SITE_URL; sem ela, placeholder — troque ao publicar.
export function urlDoSite(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "https://exemplo.com").replace(/\/$/, "");
}
