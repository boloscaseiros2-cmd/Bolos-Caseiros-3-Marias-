import Link from "next/link";
import { Produto, formatarPreco, emojiDaCategoria } from "@/data/catalogo";
import { fotoDe } from "@/lib/fotos";
import { temTamanho } from "@/data/adicionais";
import { FotoProduto } from "@/components/FotoProduto";
import { BotaoEditarProduto, BotaoPausarProduto, SetinhasProduto } from "@/components/AdminProduto";

export function CardProduto({ produto }: { produto: Produto }) {
  const foto = produto.foto === undefined ? fotoDe(produto.slug) : produto.foto;
  // "A partir de" quando algum grupo define o preço (tamanho): grupos
  // do banco quando vieram, senão os do código.
  const aPartirDe = produto.grupos?.length
    ? produto.grupos.some((g) => g.definePreco)
    : temTamanho(produto.slug, produto.categoria);
  const emPromocao = produto.preco !== null && produto.precoAntigo != null
    && produto.precoAntigo > produto.preco;
  const desconto = emPromocao
    ? Math.round((1 - (produto.preco as number) / (produto.precoAntigo as number)) * 100)
    : 0;
  return (
    <li className={`card${produto.pausado ? " card-pausado" : ""}`}>
      {produto.selo === "mais-vendido" ? (
        <span className="card-selo card-selo-vendido">Mais vendido</span>
      ) : produto.selo === "novo" ? (
        <span className="card-selo card-selo-novo">Novo</span>
      ) : null}
      <Link href={`/produto/${produto.slug}`} className="card-link" prefetch>
        <span className="card-foto" style={{ viewTransitionName: `foto-${produto.slug.replace(/[^a-z0-9-]/gi, "-")}` } as React.CSSProperties}>
          {foto ? <FotoProduto src={foto} alt={produto.nome} largura={92} altura={92} sizes="92px" /> : <span className="card-foto-emoji" aria-hidden="true">{emojiDaCategoria(produto.categoria)}</span>}
        </span>
        <div className="card-corpo">
          <h3 className="card-nome">{produto.nome}</h3>
          {produto.pausado ? <p className="card-selo-pausado">Pausado</p> : null}
          {produto.observacao ? <p className="card-obs">{produto.observacao}</p> : null}
          <p className={`card-preco${produto.pendente ? " card-preco-pendente" : ""}`}>
            {emPromocao ? (
              <s className="card-preco-antigo">{formatarPreco(produto.precoAntigo ?? null)}</s>
            ) : null}
            {aPartirDe ? "A partir de " : ""}
            {formatarPreco(produto.preco)}
            {emPromocao && desconto > 0 ? (
              <span className="card-desconto">-{desconto}%</span>
            ) : null}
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
        <SetinhasProduto produto={produto} />
      </div>
    </li>
  );
}
