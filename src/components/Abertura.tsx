"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Entrada } from "@/components/Entrada";

// Animação 35 — intro de carregamento (ver docs/ANIMACOES.md).
// Aparece uma vez por sessão, só na página inicial; o cardápio
// inteiro carrega por baixo, sem esperar a intro. Ao fim do
// carregamento (ou ao toque) abre direto no cardápio — sem vídeo e
// sem desvio para cadastro. prefers-reduced-motion: não aparece.

const CHAVE_SESSAO = "intro-carregamento-vista";

export function Abertura() {
  const [mostrar, setMostrar] = useState(false);
  const caminho = usePathname();

  useEffect(() => {
    if (caminho !== "/") { setMostrar(false); return; }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    try {
      if (!sessionStorage.getItem(CHAVE_SESSAO)) setMostrar(true);
    } catch {
      setMostrar(true);
    }
  }, [caminho]);

  // Enquanto a intro cobre a tela, a página de baixo não rola;
  // assim que ela sai, a rolagem volta ao normal.
  useEffect(() => {
    if (!mostrar) return;
    const anterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = anterior; };
  }, [mostrar]);

  function aoTerminar() {
    try { sessionStorage.setItem(CHAVE_SESSAO, "1"); } catch { /* segue sem gravar */ }
    setMostrar(false);
  }

  if (!mostrar) return null;
  return <Entrada aoTerminar={aoTerminar} />;
}
