"use client";
import { useEffect, useState } from "react";
import Link from "next/link";

// Aviso de cookies simples: o site só usa o necessário (cookie de
// conta e dados locais do carrinho/preferências), sem rastreador de
// publicidade nem análise de visitas. O aviso não bloqueia o
// cardápio, aparece uma vez e a resposta fica guardada no aparelho.
const CHAVE = "aviso-cookies-resposta";

export function AvisoCookies() {
  const [visivel, setVisivel] = useState(false);

  useEffect(() => {
    try {
      if (!localStorage.getItem(CHAVE)) setVisivel(true);
    } catch { /* sem armazenamento: não mostra */ }
  }, []);

  function aceitar() {
    try { localStorage.setItem(CHAVE, "aceitar"); } catch { /* segue */ }
    setVisivel(false);
  }

  if (!visivel) return null;
  return (
    <div className="aviso-cookies" role="region" aria-label="Aviso de cookies">
      <p>
        Usamos só o necessário para o site funcionar (sua conta e o
        carrinho neste aparelho), sem rastreadores de publicidade.{" "}
        <Link href="/cookies">Saiba mais</Link>
      </p>
      <div className="aviso-cookies-botoes">
        <button type="button" className="botao botao-principal" onClick={aceitar}>
          Aceitar cookies
        </button>
      </div>
    </div>
  );
}
