import Link from "next/link";
import { notFound } from "next/navigation";
import { CATEGORIAS, formatarPreco, emojiDaCategoria } from "@/data/catalogo";
import { loja } from "@/config/loja";
import { linkWhatsApp } from "@/lib/site";
import { fotoDe } from "@/lib/fotos";
import { gruposDe } from "@/data/adicionais";
import { MontarItem } from "@/components/MontarItem";
import { FotoProduto } from "@/components/FotoProduto";
import { BotaoEditarProduto } from "@/components/EditarProduto";
import { lerCatalogoServidor } from "@/lib/catalogo-servidor";
import { ehAdminDaPagina } from "@/lib/admin-servidor";

// Página do produto: foto, descrição, preço e montagem do item.
// Fase B: produto e grupos vêm do banco (fallback total para o
// código). Slug fora do catálogo = 404; pausado também é 404 para o
// cliente, mas a admin logada abre com selo "Pausado" para reativar.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { produtos } = await lerCatalogoServidor();
  const p = produtos.find((x) => x.slug === slug && !x.pausado);
  if (!p) return { title: "Produto não encontrado" };
  return { title: p.nome, description: p.observacao || `Peça ${p.nome} em ${loja.nome}.` };
}

export default async function PaginaProduto({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [{ produtos }, admin] = await Promise.all([
    lerCatalogoServidor(),
    ehAdminDaPagina(),
  ]);
  const produto = produtos.find((p) => p.slug === slug);
  if (!produto || (produto.pausado && !admin)) notFound();
  const grupos = (produto.grupos?.length ? produto.grupos : gruposDe(produto.slug, produto.categoria));
  const aPartirDe = grupos.some((g) => g.definePreco);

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
          {produto.pausado ? <p className="card-selo-pausado">Pausado</p> : null}
          {produto.observacao ? <p className="produto-obs">{produto.observacao}</p> : null}
          <p className="produto-preco">
            {produto.preco !== null && produto.precoAntigo != null && produto.precoAntigo > produto.preco ? (
              <s className="card-preco-antigo">{formatarPreco(produto.precoAntigo)}</s>
            ) : null}
            {aPartirDe ? "A partir de " : ""}{formatarPreco(produto.preco)}
            {produto.preco !== null && produto.precoAntigo != null && produto.precoAntigo > produto.preco ? (
              <span className="card-desconto">-{Math.round((1 - produto.preco / produto.precoAntigo) * 100)}%</span>
            ) : null}
          </p>
          {produto.pendente ? (
            <p className="alerta" role="note">Preço a confirmar com o estabelecimento.</p>
          ) : null}

          {/* Só a admin logada vê (EditarProduto confere a conta). */}
          <BotaoEditarProduto produto={produto} />

          {produto.pausado ? (
            <p className="alerta" role="note">
              Produto pausado: ele não aparece para o cliente. Reative em Editar para voltar a vender.
            </p>
          ) : (
            <MontarItem
              produto={{ slug: produto.slug, nome: produto.nome, preco: produto.preco, categoria: produto.categoria, foto }}
              grupos={grupos}
            />
          )}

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
