import Link from "next/link";
import { Produto, formatarPreco, emojiDaCategoria } from "@/data/catalogo";
import { fotoDe } from "@/lib/fotos";
import { temTamanho } from "@/data/adicionais";
import { FotoProduto } from "@/components/FotoProduto";
import { BotaoEditarProduto, BotaoPausarProduto } from "@/components/EditarProduto";

export function CardProduto({ produto }: { produto: Produto }) {
  const foto = produto.foto === undefined ? fotoDe(produto.slug) : produto.foto;
  // "A partir de" quando algum grupo define o preço (tamanho): grupos
  // do banco quando vieram, senão os do código.
  const aPartirDe = produto.grupos
    ? produto.grupos.some((g) => g.definePreco)
    : temTamanho(produto.slug, produto.categoria);
  return (
    <li className={`card${produto.pausado ? " card-pausado" : ""}`}>
      <Link href={`/produto/${produto.slug}`} className="card-link">
        <span className="card-foto" style={{ viewTransitionName: `foto-${produto.slug.replace(/[^a-z0-9-]/gi, "-")}` } as React.CSSProperties}>
          {foto ? <FotoProduto src={foto} alt={produto.nome} largura={92} altura={92} sizes="92px" /> : <span className="card-foto-emoji" aria-hidden="true">{emojiDaCategoria(produto.categoria)}</span>}
        </span>
        <div className="card-corpo">
          <h3 className="card-nome">{produto.nome}</h3>
          {produto.pausado ? <p className="card-selo-pausado">Pausado</p> : null}
          {produto.observacao ? <p className="card-obs">{produto.observacao}</p> : null}
          <p className={`card-preco${produto.pendente ? " card-preco-pendente" : ""}`}>
            {aPartirDe ? "A partir de " : ""}
            {formatarPreco(produto.preco)}
          </p>
          {produto.pendente ? (
            <p className="card-aviso">Preço a confirmar com o estabelecimento</p>
          ) : null}
        </div>
      </Link>
      {/* Só a admin logada vê: pausar/despausar direto abaixo do
          preço, sem abrir o Editar (EditarProduto confere a conta). */}
      <div className="card-acoes-admin">
        <BotaoPausarProduto produto={produto} />
        <BotaoEditarProduto produto={produto} />
      </div>
    </li>
  );
}
