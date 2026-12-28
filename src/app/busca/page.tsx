"use client";
import { useMemo, useState } from "react";
import { buscar } from "@/data/catalogo";
import { CardProduto } from "@/components/CardProduto";
import { EstadoVazio } from "@/components/Estado";

export default function PaginaBusca() {
  const [termo, setTermo] = useState("");
  const resultados = useMemo(() => buscar(termo), [termo]);
  const buscou = termo.trim().length > 0;

  return (
    <>
      <h1 className="titulo-pagina">Pesquisar</h1>
      <form className="form-busca" role="search" onSubmit={(e) => e.preventDefault()}>
        <label className="rotulo" htmlFor="campo-busca">Nome do produto</label>
        <div className="busca-linha">
          <input
            id="campo-busca"
            className="campo"
            type="search"
            value={termo}
            onChange={(e) => setTermo(e.target.value)}
            placeholder="Ex.: bolo de cenoura"
            autoComplete="off"
          />
          {buscou ? (
            <button type="button" className="botao botao-limpar" onClick={() => setTermo("")}>
              Limpar
            </button>
          ) : null}
        </div>
      </form>

      {!buscou ? (
        <EstadoVazio titulo="Digite para pesquisar" texto="Busque pelo nome do produto." />
      ) : resultados.length === 0 ? (
        <EstadoVazio titulo="Nenhum resultado" texto={`Não encontramos produtos para "${termo}".`} />
      ) : (
        <>
          <p className="contagem">{resultados.length} {resultados.length === 1 ? "resultado" : "resultados"} para “{termo}”</p>
          <ul className="grade-produtos">
            {resultados.map((p) => <CardProduto key={p.slug} produto={p} />)}
          </ul>
        </>
      )}
    </>
  );
}
