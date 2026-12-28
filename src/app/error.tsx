"use client";
import Link from "next/link";

export default function Erro({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="estado estado-erro" role="alert">
      <h2 className="estado-titulo">Não foi possível carregar esta página</h2>
      <p className="estado-texto">Ocorreu uma falha. Você pode tentar novamente ou voltar ao início.</p>
      <div className="acoes-carrinho">
        <button type="button" className="botao botao-principal" onClick={() => reset()}>Tentar novamente</button>
        <Link href="/" className="botao botao-secundario">Voltar ao início</Link>
      </div>
    </div>
  );
}
