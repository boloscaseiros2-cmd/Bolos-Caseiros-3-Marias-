import Link from "next/link";
import { notFound } from "next/navigation";
import { PRODUTOS, CATEGORIAS, formatarPreco, emojiDaCategoria } from "@/data/catalogo";
import { loja } from "@/config/loja";
import { linkWhatsApp } from "@/lib/site";
import { fotoDe } from "@/lib/fotos";
import { gruposDe, temTamanho } from "@/data/adicionais";
import { MontarItem } from "@/components/MontarItem";
import { FotoProduto } from "@/components/FotoProduto";

// Página do produto: foto, descrição, preço e montagem do item
// (complementos de src/data/adicionais.ts). Slug fora do catálogo = 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return PRODUTOS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = PRODUTOS.find((x) => x.slug === slug);
  if (!p) return { title: "Produto não encontrado" };
  return { title: p.nome, description: p.observacao || `Peça ${p.nome} em ${loja.nome}.` };
}

export default async function PaginaProduto({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const produto = PRODUTOS.find((p) => p.slug === slug);
  if (!produto) notFound();

  const categoria = CATEGORIAS.find((c) => c.slug === produto.categoria);
  const foto = produto.foto === undefined ? fotoDe(produto.slug) : produto.foto;

  return (
    <>
      <nav className="trilha" aria-label="Você está em">
        <Link href="/">Início</Link>
        <span aria-hidden="true">/</span>
        {categoria ? <Link href={`/categoria/${categoria.slug}`}>{categoria.nome}</Link> : null}
        <span aria-hidden="true">/</span>
        <span>{produto.nome}</span>
      </nav>

      <article className="produto">
        <div className="produto-foto" style={{ viewTransitionName: `foto-${produto.slug.replace(/[^a-z0-9-]/gi, "-")}` } as React.CSSProperties}>
          {foto ? <FotoProduto src={foto} alt={produto.nome} largura={800} altura={600} sizes="(max-width: 767px) calc(100vw - 32px), 536px" prioridade /> : <span className="card-foto-placeholder"><span className="card-foto-emoji" aria-hidden="true">{emojiDaCategoria(produto.categoria)}</span> sem foto</span>}
        </div>

        <div className="produto-info">
          {categoria ? <p className="produto-categoria">{categoria.nome}</p> : null}
          <h1 className="titulo-pagina">{produto.nome}</h1>
          {produto.observacao ? <p className="produto-obs">{produto.observacao}</p> : null}
          <p className="produto-preco">{temTamanho(produto.slug, produto.categoria) ? "A partir de " : ""}{formatarPreco(produto.preco)}</p>
          {produto.pendente ? (
            <p className="alerta" role="note">Preço a confirmar com o estabelecimento.</p>
          ) : null}

          <MontarItem
            produto={{ slug: produto.slug, nome: produto.nome, preco: produto.preco, categoria: produto.categoria, foto }}
            grupos={gruposDe(produto.slug, produto.categoria)}
          />

          <p className="ajuda">
            <a href={linkWhatsApp(`Olá! Tenho uma dúvida sobre ${produto.nome}.`)} target="_blank" rel="noopener noreferrer">
              Tirar dúvida no WhatsApp
            </a>
          </p>
        </div>
      </article>
    </>
  );
}
