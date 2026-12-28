// "Repetir último pedido": remonta o carrinho com os itens do pedido
// anterior, sempre com nome/preço ATUAIS (revalidarItens; o servidor
// confere de novo ao finalizar). Item que saiu do cardápio não entra
// e o nome dele volta em `faltaram` para avisar o cliente.
import { PRODUTOS } from "@/data/catalogo";
import { revalidarItens } from "@/lib/preco";
import { buscarCatalogoCliente } from "@/lib/catalogo-cliente";
import { substituirItens, type ItemCarrinho } from "@/components/Carrinho";

export type ItemRepetir = {
  slug?: string; nome: string; quantidade: number;
  montagem?: string[]; obs?: string;
};

const CHAVE = "cardapio:ultimo-pedido";

// Aparelho lembrado (sem login): guarda os itens do último pedido
// enviado neste aparelho. Só itens, nenhum dado pessoal.
export function guardarUltimoPedido(itens: ItemRepetir[]) {
  try { localStorage.setItem(CHAVE, JSON.stringify(itens.slice(0, 50))); } catch { /* sem espaço */ }
}
export function ultimoPedidoDoAparelho(): ItemRepetir[] {
  try {
    const d = JSON.parse(localStorage.getItem(CHAVE) ?? "[]");
    return Array.isArray(d) ? d.filter((i) => i && typeof i.nome === "string") : [];
  } catch { return []; }
}

export async function repetirPedido(
  itens: ItemRepetir[]
): Promise<{ ok: boolean; faltaram: string[] }> {
  const porNome = new Map<string, string>();
  const catalogo = (await buscarCatalogoCliente()) ?? PRODUTOS;
  for (const p of catalogo) porNome.set(p.nome, p.slug);

  const faltaram: string[] = [];
  const candidatos: ItemCarrinho[] = [];
  for (const i of itens) {
    const slug = i.slug ?? porNome.get(i.nome);
    if (!slug) { faltaram.push(i.nome); continue; }
    candidatos.push({
      id: `${slug}-repetir-${candidatos.length}`, slug, nome: i.nome,
      preco: null, quantidade: Math.max(1, Math.floor(i.quantidade) || 1),
      obs: i.obs ?? "", montagem: i.montagem ?? [],
    });
  }
  const rev = await revalidarItens(candidatos);
  const nomePorSlug = new Map(candidatos.map((c) => [c.slug, c.nome]));
  for (const slug of rev.removidos) faltaram.push(nomePorSlug.get(slug) ?? slug);
  if (rev.itens.length === 0) return { ok: false, faltaram };
  substituirItens(rev.itens);
  return { ok: true, faltaram };
}
