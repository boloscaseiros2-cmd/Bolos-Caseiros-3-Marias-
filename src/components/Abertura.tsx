"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Entrada } from "@/components/Entrada";

// Entrada de produção (só "Ver cardápio"). Aparece uma vez por sessão: ao voltar do
// cardápio na mesma sessão, não mostra de novo. O cardápio carrega por baixo,
// sem esperar imagem ou efeito.

export function Abertura() {
  const [mostrar, setMostrar] = useState(false);
  const caminho = usePathname();

  useEffect(() => {
    // A tela de entrada só aparece na página inicial. Em /login, /cadastro e
    // demais rotas ela nunca cobre a página.
    if (caminho !== "/") { setMostrar(false); return; }
    try {
      if (!sessionStorage.getItem("entrada-vista")) setMostrar(true);
    } catch {
      setMostrar(true);
    }
  }, [caminho]);

  if (!mostrar) return null;
  return (
    <Entrada
      aoEntrar={() => {
        try { sessionStorage.setItem("entrada-vista", "1"); } catch { /* segue sem gravar */ }
        setMostrar(false);
      }}
    />
  );
}
