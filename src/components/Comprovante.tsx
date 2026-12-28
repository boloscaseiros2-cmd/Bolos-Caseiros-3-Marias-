"use client";
import { formatarMoeda } from "@/lib/entrega";

// Resumo do pedido para o cliente conferir antes de enviar pelo WhatsApp.
// O preço a confirmar não entra no total, e isso fica dito em texto.
type ItemResumo = {
  nome: string;
  quantidade: number;
  preco: number | null;
  montagem?: string[];
  obs?: string;
};

export function Comprovante({
  itens, total, taxa, pagamento, bandeira, cupom, desconto,
}: {
  itens: ItemResumo[];
  total: number;
  taxa: number;
  pagamento: string;
  bandeira: string;
  cupom?: string;
  desconto?: number;
  cupomTipo?: "reais" | "porcentagem";
  cupomValor?: number;
}) {
  const pendentes = itens.filter((i) => i.preco === null);
  const subtotal = itens.reduce((s, i) => s + (i.preco ?? 0) * i.quantidade, 0);

  return (
    <section className="bloco comprovante" aria-labelledby="titulo-conferencia">
      <h2 id="titulo-conferencia" className="bloco-titulo">Confira seu pedido</h2>
      {itens.map((i, idx) => (
        <div key={idx}>
          <div className="comprovante-linha">
            <span>{i.quantidade}× {i.nome}</span>
            <strong>{i.preco !== null ? formatarMoeda(i.preco * i.quantidade) : "a confirmar"}</strong>
          </div>
          {i.montagem && i.montagem.length > 0 ? (
            <p className="resumo-obs">{i.montagem.join(" · ")}</p>
          ) : null}
          {i.obs?.trim() ? <p className="resumo-obs">Obs.: {i.obs.trim()}</p> : null}
        </div>
      ))}
      <div className="comprovante-linha"><span>Subtotal</span><strong>{formatarMoeda(subtotal)}</strong></div>
      {cupom && desconto && desconto > 0 ? (
        <div className="comprovante-linha"><span>Cupom</span><strong>-{formatarMoeda(desconto)}</strong></div>
      ) : null}
      <div className="comprovante-linha"><span>Taxa de entrega</span><strong>{formatarMoeda(taxa)}</strong></div>
      <div className="comprovante-linha"><span>Total</span><strong>{formatarMoeda(total)}</strong></div>
      <div className="comprovante-linha"><span>Pagamento</span><strong>{pagamento}{bandeira ? ` — ${bandeira}` : ""}</strong></div>
      {pendentes.length > 0 ? (
        <p className="comprovante-aviso" role="note">
          {pendentes.length === 1 ? "1 item está" : `${pendentes.length} itens estão`} com preço a confirmar e não
          entram no total. O estabelecimento informará o valor final.
        </p>
      ) : null}
    </section>
  );
}
