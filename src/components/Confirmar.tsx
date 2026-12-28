"use client";
import { useEffect, useRef, useState } from "react";

// Modal próprio de confirmação (substitui confirm/alert/prompt nativos,
// que mostravam o domínio feio do navegador). Uso:
//   if (!(await confirmar("Esvaziar o carrinho?"))) return;
//   const v = await pedirTexto("Valor (R$)", "10,00"); // null = cancelou
type Pedido = {
  texto: string;
  rotuloOk: string;
  perigo: boolean;
  entrada?: string;
  resolver: (v: boolean | string | null) => void;
};
let abrir: ((p: Pedido) => void) | null = null;

export function confirmar(texto: string, rotuloOk = "Confirmar", perigo = false) {
  return new Promise<boolean>((resolver) => {
    if (!abrir) return resolver(false);
    abrir({ texto, rotuloOk, perigo, resolver: (v) => resolver(v === true) });
  });
}
export function pedirTexto(texto: string, inicial = "", rotuloOk = "Confirmar") {
  return new Promise<string | null>((resolver) => {
    if (!abrir) return resolver(null);
    abrir({ texto, rotuloOk, perigo: false, entrada: inicial,
      resolver: (v) => resolver(typeof v === "string" ? v : null) });
  });
}

export function ConfirmarHost() {
  const [pedido, setPedido] = useState<Pedido | null>(null);
  const [valor, setValor] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    abrir = (p) => { setValor(p.entrada ?? ""); setPedido(p); };
    return () => { abrir = null; };
  }, []);
  useEffect(() => {
    if (pedido?.entrada !== undefined) inputRef.current?.focus();
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") fechar(null); };
    if (pedido) window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [pedido]);

  if (!pedido) return null;
  const fechar = (v: boolean | string | null) => { pedido.resolver(v); setPedido(null); };
  const ok = () => fechar(pedido.entrada !== undefined ? valor : true);

  return (
    <div className="confirmar-fundo" role="dialog" aria-modal="true"
      onClick={() => fechar(null)}>
      <div className="confirmar-caixa" onClick={(e) => e.stopPropagation()}>
        <p className="confirmar-texto">{pedido.texto}</p>
        {pedido.entrada !== undefined && (
          <input ref={inputRef} className="confirmar-entrada" value={valor}
            inputMode="decimal" onChange={(e) => setValor(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") ok(); }} />
        )}
        <div className="confirmar-botoes">
          <button type="button"
            className={`botao ${pedido.perigo ? "confirmar-cancelar" : "botao-secundario"}`}
            onClick={() => fechar(null)}>Cancelar</button>
          <button type="button" autoFocus={pedido.entrada === undefined}
            className={`botao ${pedido.perigo ? "confirmar-perigo" : "botao-principal"}`}
            onClick={ok}>{pedido.rotuloOk}</button>
        </div>
      </div>
    </div>
  );
}
