import Link from "next/link";
import { notFound } from "next/navigation";
import { CATEGORIAS, PRODUTOS } from "@/data/catalogo";
import { CardProduto } from "@/components/CardProduto";
import { EstadoVazio } from "@/components/Estado";

// Página de uma categoria do catálogo (src/data/catalogo.ts).
export const dynamicParams = false;

export function generateStaticParams() {
  return CATEGORIAS.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const cat = CATEGORIAS.find((c) => c.slug === slug);
  if (!cat) return { title: "Categoria não encontrada" };
  return { title: cat.nome, description: `Produtos da categoria ${cat.nome}.` };
}

export default async function PaginaCategoria({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const cat = CATEGORIAS.find((c) => c.slug === slug);
  if (!cat) notFound();
  const itens = PRODUTOS.filter((p) => p.categoria === cat.slug);

  return (
    <>
      <nav className="trilha" aria-label="Você está em">
        <Link href="/">Início</Link> <span aria-hidden="true">/</span> <span>{cat.nome}</span>
      </nav>
      <h1 className="titulo-pagina">{cat.nome}</h1>
      {itens.length === 0 ? (
        <EstadoVazio
          titulo="Nenhum produto nesta categoria"
          texto="Ainda não há itens cadastrados nesta categoria."
        />
      ) : (
        <>
          <p className="contagem">{itens.length} {itens.length === 1 ? "item" : "itens"}</p>
          <ul className="grade-produtos">
            {itens.map((p) => <CardProduto key={p.slug} produto={p} />)}
          </ul>
        </>
      )}
    </>
  );
}
