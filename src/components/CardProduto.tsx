import Link from "next/link";
import { Produto, formatarPreco, emojiDaCategoria } from "@/data/catalogo";
import { fotoDe } from "@/lib/fotos";
import { temTamanho } from "@/data/adicionais";
import { FotoProduto } from "@/components/FotoProduto";

export function CardProduto({ produto }: { produto: Produto }) {
  const foto = produto.foto === undefined ? fotoDe(produto.slug) : produto.foto;
  return (
    <li className="card">
      <Link href={`/produto/${produto.slug}`} className="card-link">
        <span className="card-foto" style={{ viewTransitionName: `foto-${produto.slug.replace(/[^a-z0-9-]/gi, "-")}` } as React.CSSProperties}>
          {foto ? <FotoProduto src={foto} alt={produto.nome} largura={92} altura={92} sizes="92px" /> : <span className="card-foto-emoji" aria-hidden="true">{emojiDaCategoria(produto.categoria)}</span>}
        </span>
        <div className="card-corpo">
          <h3 className="card-nome">{produto.nome}</h3>
          {produto.observacao ? <p className="card-obs">{produto.observacao}</p> : null}
          <p className={`card-preco${produto.pendente ? " card-preco-pendente" : ""}`}>
            {temTamanho(produto.slug, produto.categoria) ? "A partir de " : ""}
            {formatarPreco(produto.preco)}
          </p>
          {produto.pendente ? (
            <p className="card-aviso">Preço a confirmar com o estabelecimento</p>
          ) : null}
        </div>
      </Link>
    </li>
  );
}
