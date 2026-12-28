import Link from "next/link";
import { notFound } from "next/navigation";
import { CardProduto } from "@/components/CardProduto";
import { EstadoVazio } from "@/components/Estado";
import { BotaoAdicionarProduto } from "@/components/EditarProduto";
import { lerCatalogoServidor } from "@/lib/catalogo-servidor";
import { ehAdminDaPagina } from "@/lib/admin-servidor";
import { produtosPublicos } from "@/lib/produto-validacao";

// Página de uma categoria: produtos do banco (fase B, fallback total
// para o código); pausado só aparece para a admin logada, com selo.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { categorias } = await lerCatalogoServidor();
  const cat = categorias.find((c) => c.slug === slug);
  if (!cat) return { title: "Categoria não encontrada" };
  return { title: cat.nome, description: `Produtos da categoria ${cat.nome}.` };
}

export default async function PaginaCategoria({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [{ produtos, categorias }, admin] = await Promise.all([
    lerCatalogoServidor(),
    ehAdminDaPagina(),
  ]);
  const cat = categorias.find((c) => c.slug === slug);
  if (!cat) notFound();
  const visiveis = admin ? produtos : produtosPublicos(produtos);
  const itens = visiveis.filter((p) => p.categoria === cat.slug);

  return (
    <>
      <nav className="trilha" aria-label="Você está em">
        <Link href="/">Início</Link> <span aria-hidden="true">/</span> <span>{cat.nome}</span>
      </nav>
      <h1 className="titulo-pagina">{cat.nome}</h1>
      {itens.length === 0 ? (
        <>
          <EstadoVazio
            titulo="Nenhum produto nesta categoria"
            texto="Ainda não há itens cadastrados nesta categoria."
          />
          <BotaoAdicionarProduto categoria={cat.slug} />
        </>
      ) : (
        <>
          <p className="contagem">{itens.length} {itens.length === 1 ? "item" : "itens"}</p>
          <ul className="grade-produtos">
            {itens.map((p) => <CardProduto key={p.slug} produto={p} />)}
          </ul>
          <BotaoAdicionarProduto categoria={cat.slug} />
        </>
      )}
    </>
  );
}
