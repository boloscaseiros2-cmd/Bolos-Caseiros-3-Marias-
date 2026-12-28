"use client";
import { useEffect, useState } from "react";
import { Entrada } from "@/components/Entrada";

// Animação 35 — intro de carregamento (ver docs/ANIMACOES.md).
// O overlay já vem visível no HTML do servidor, desde o primeiro
// paint: nada de cardápio aparecendo antes da animação. Quem decide
// se ela aparece é o script inline do layout, que marca `sem-intro`
// no <html> antes de pintar quando já foi vista na sessão, quando o
// aparelho pede reduced-motion ou fora da página inicial — nesses
// casos o CSS crítico esconde o overlay sem piscar. Aqui o estado
// inicial é o mesmo do HTML servido (visível) e o efeito só desmonta
// quando a marca `sem-intro` está presente. Uma vez por sessão, só
// na inicial; o cardápio inteiro carrega por baixo, sem esperar.

const CHAVE_SESSAO = "intro-carregamento-vista";

export function Abertura() {
  const [mostrar, setMostrar] = useState(true);

  useEffect(() => {
    if (document.documentElement.classList.contains("sem-intro")) {
      // Voltou para a inicial na mesma sessão: garante rolagem livre
      // e logo visível, sem resto da intro anterior.
      document.documentElement.classList.remove("com-intro");
      document.body.style.overflow = "";
      setMostrar(false);
    }
  }, []);

  // Enquanto a intro cobre a tela, a página de baixo não rola;
  // assim que ela sai, a rolagem volta ao normal.
  useEffect(() => {
    if (!mostrar) return;
    if (document.documentElement.classList.contains("sem-intro")) return;
    const anterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = anterior; };
  }, [mostrar]);

  function aoTerminar() {
    try { sessionStorage.setItem(CHAVE_SESSAO, "1"); } catch { /* segue sem gravar */ }
    document.documentElement.classList.remove("com-intro");
    document.documentElement.classList.add("sem-intro");
    setMostrar(false);
  }

  if (!mostrar) return null;
  return <Entrada aoTerminar={aoTerminar} />;
}
