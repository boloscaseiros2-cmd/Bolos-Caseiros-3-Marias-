"use client";
import { useMemo, useRef, useState } from "react";
import { buscar } from "@/data/catalogo";
import { CardProduto } from "@/components/CardProduto";

// Busca que abre ali mesmo no hero, sem trocar de página: toca em
// "Pesquisar no cardápio", a aba expande e os resultados aparecem embaixo.
// Animação 13: a lupa gira virando X ao abrir (redesign.css).
export function BuscaInline() {
  const [aberta, setAberta] = useState(false);
  const [termo, setTermo] = useState("");
  const campo = useRef<HTMLInputElement>(null);
  const resultados = useMemo(() => buscar(termo), [termo]);

  function abrir() {
    setAberta(true);
    window.setTimeout(() => campo.current?.focus(), 260);
  }

  return (
    <div className={`busca-inline${aberta ? " aberta" : ""}`} id="busca">
      {!aberta ? (
        <button type="button" className="busca-atalho" onClick={abrir} aria-expanded={false}>
          <span className="busca-icone" aria-hidden="true">🔎</span> Pesquisar no cardápio
        </button>
      ) : (
        <form className="busca-inline-form" role="search" onSubmit={(e) => e.preventDefault()}>
          <input
            ref={campo}
            className="campo busca-inline-campo"
            type="search"
            value={termo}
            onChange={(e) => setTermo(e.target.value)}
            placeholder="Pesquisar no cardápio"
            aria-label="Pesquisar no cardápio"
            autoComplete="off"
          />
          <button type="button" className="botao botao-limpar busca-fechar" aria-label="Fechar busca" onClick={() => { setTermo(""); setAberta(false); }}>
            <span className="busca-icone busca-icone-x" aria-hidden="true">🔎</span> Fechar
          </button>
        </form>
      )}
      {aberta && termo.trim() ? (
        resultados.length === 0 ? (
          <p className="busca-inline-vazio">Nenhum resultado para “{termo}”.</p>
        ) : (
          <ul className="grade-produtos busca-inline-resultados">
            {resultados.map((p) => <CardProduto key={p.slug} produto={p} />)}
          </ul>
        )
      ) : null}
    </div>
  );
}
