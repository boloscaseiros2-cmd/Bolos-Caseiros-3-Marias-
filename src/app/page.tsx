import { CATEGORIAS, PRODUTOS, formatarPreco } from "@/data/catalogo";
import { loja } from "@/config/loja";
import { CardProduto } from "@/components/CardProduto";
import { BuscaInline } from "@/components/BuscaInline";
import { AvaliacoesHome } from "@/components/AvaliacoesHome";
import { HorarioLoja } from "@/components/HorarioLoja";

// Página inicial do cardápio: hero da loja, busca inline, trilho de
// categorias e uma seção por categoria (ordem de src/data/catalogo.ts).
// Catálogo inteiro já carregado ao abrir — sem revelação ao rolar.
// Aberto/fechado é lido no navegador (useLoja) e conferido no servidor
// no pedido/cupom, então cache nunca mostra status errado.
export default function Inicio() {
  const grupos = CATEGORIAS
    .map((c) => ({ ...c, itens: PRODUTOS.filter((p) => p.categoria === c.slug) }))
    .filter((c) => c.itens.length);

  return (
    <>
      <section className="hero" aria-labelledby="titulo-loja">
        <div className="hero-marca">
          <a href="/" aria-label="Ir para a página inicial">
            <img className="hero-logo" src={loja.logo} alt={`Logo ${loja.nome}`} />
          </a>
          <h1 id="titulo-loja" className="hero-titulo">{loja.nome}</h1>
        </div>
        <p>{loja.slogan}</p>
        <p>{loja.endereco}</p>
        <p>Horário: <strong><HorarioLoja /></strong></p>
        <BuscaInline />
      </section>

      {/* 28. Carrossel com profundidade: destaques reais do catálogo,
          desliza com o dedo e o item do centro cresce (Interacoes.tsx). */}
      <section className="destaques" aria-label="Destaques da loja">
        <h2 className="destaques-titulo">Destaques</h2>
        <div className="destaques-trilho">
          {PRODUTOS.filter((p) => p.foto).slice(0, 6).map((p) => (
            <a key={p.slug} className="destaque" href={`/produto/${p.slug}`}>
              <img src={p.foto!} alt={p.nome} loading="lazy" width={220} height={160} />
              <span className="destaque-nome">{p.nome}</span>
              <span className="destaque-preco">{formatarPreco(p.preco)}</span>
            </a>
          ))}
        </div>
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
          <h2>{c.nome}</h2>
          <ul className="grade-produtos">
            {c.itens.map((p) => <CardProduto key={p.slug} produto={p} />)}
          </ul>
        </section>
      ))}

      <AvaliacoesHome />
    </>
  );
}
