import { formatarPreco } from "@/data/catalogo";
import { loja } from "@/config/loja";
import { CardProduto } from "@/components/CardProduto";
import { BuscaInline } from "@/components/BuscaInline";
import { AvaliacoesHome } from "@/components/AvaliacoesHome";
import { HorarioLoja } from "@/components/HorarioLoja";
import { StatusLoja } from "@/components/StatusLoja";
import { EditarHorarioLoja } from "@/components/EditarHorarioLoja";
import { DestaquesLeque } from "@/components/DestaquesLeque";
import { BotaoAdicionarCategoria, BotaoAdicionarProduto, ControlesCategoria } from "@/components/AdminProduto";
import { lerCatalogoServidor } from "@/lib/catalogo-servidor";
import { ehAdminDaPagina } from "@/lib/admin-servidor";
import { produtosPublicos } from "@/lib/produto-validacao";

// Página inicial do cardápio: hero da loja, busca inline, trilho de
// categorias e uma seção por categoria (ordem de src/data/catalogo.ts).
// Catálogo inteiro já carregado ao abrir — sem revelação ao rolar.
// Aberto/fechado é lido no navegador (useLoja) e conferido no servidor
// no pedido/cupom, então cache nunca mostra status errado.
// Fase B: produtos vêm do banco (fallback total para o código);
// pausado some para o cliente e a admin logada vê com selo "Pausado"
// + botões de edição. Dinâmica porque depende de banco e de quem
// está logado; o catálogo em si tem cache curto no servidor.
export const dynamic = "force-dynamic";

export default async function Inicio() {
  const [{ produtos, categorias }, admin] = await Promise.all([
    lerCatalogoServidor(),
    ehAdminDaPagina(),
  ]);
  const visiveis = admin ? produtos : produtosPublicos(produtos);
  const grupos = categorias
    .map((c) => ({ ...c, itens: visiveis.filter((p) => p.categoria === c.slug) }))
    .filter((c) => c.itens.length || admin);

  return (
    <>
      <section className="hero" aria-labelledby="titulo-loja">
        <StatusLoja />
        <div className="hero-marca">
          <a href="/" aria-label="Ir para a página inicial">
            <img className="hero-logo" src={loja.logo} alt={`Logo ${loja.nome}`} width={96} height={96} fetchPriority="high" />
          </a>
          <h1 id="titulo-loja" className="hero-titulo">{loja.nome}</h1>
        </div>
        <p>{loja.slogan}</p>
        <p>Horário: <strong><HorarioLoja /></strong> <EditarHorarioLoja /></p>
        <BuscaInline />
      </section>

      {/* 36. Leque de fotos: destaques reais do catálogo em leque
          (DestaquesLeque.tsx), substituindo o carrossel 28. */}
      <DestaquesLeque
        itens={(produtosPublicos(produtos).some((p) => p.destaque && p.foto)
          ? produtosPublicos(produtos).filter((p) => p.destaque && p.foto)
          : produtosPublicos(produtos).filter((p) => p.foto)
        ).slice(0, 6).map((p) => ({
          slug: p.slug,
          nome: p.nome,
          preco: formatarPreco(p.preco),
          foto: p.foto!,
        }))}
      />

      {/* 47. Aviso de encomenda para festa (sem prazo inventado). */}
      <section className="aviso-festa" aria-label="Encomenda para festa">
        <p>
          <strong>Vai ter festa?</strong> Encomende seu bolo com
          antecedência pelo WhatsApp e garanta a data.
        </p>
        <a
          className="botao botao-principal aviso-festa-botao"
          href={`https://wa.me/${loja.whatsapp}?text=${encodeURIComponent("Olá! Quero encomendar um bolo para uma festa. Podem me passar as opções?")}`}
          target="_blank"
          rel="noreferrer"
        >
          Encomendar pelo WhatsApp
        </a>
      </section>

      <nav className="trilho" aria-label="Categorias">
        {grupos.map((c) => (
          <a key={c.slug} href={`#${c.slug}`}>
            {c.emoji ? <span aria-hidden="true">{c.emoji}</span> : null}{c.nome}
          </a>
        ))}
      </nav>

      {grupos.map((c) => (
        <section key={c.slug} id={c.slug} className="grupo">
          <h2>{c.nome} <ControlesCategoria categoria={c} /></h2>
          <ul className="grade-produtos">
            {c.itens.map((p) => <CardProduto key={p.slug} produto={p} />)}
          </ul>
          {/* Só a admin logada vê (EditarProduto confere a conta). */}
          <BotaoAdicionarProduto categoria={c.slug} />
        </section>
      ))}

      <BotaoAdicionarCategoria />

      <AvaliacoesHome />
    </>
  );
}
