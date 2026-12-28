"use client";
import { useState } from "react";

// Campo de senha com olho para mostrar/ocultar o que foi digitado,
// antes de criar o cadastro ou entrar (pedido do Gustavo).
export default function CampoSenha(props: {
  id: string;
  value: string;
  onChange: (valor: string) => void;
  autoComplete: string;
  maxLength?: number;
}) {
  const [visivel, setVisivel] = useState(false);
  return (
    <div className="campo-senha">
      <input
        id={props.id}
        className="campo"
        type={visivel ? "text" : "password"}
        autoComplete={props.autoComplete}
        value={props.value}
        maxLength={props.maxLength}
        onChange={(e) => props.onChange(e.target.value)}
        required
      />
      <button
        type="button"
        className="campo-senha-olho"
        aria-label={visivel ? "Ocultar senha" : "Mostrar senha"}
        aria-pressed={visivel}
        onClick={() => setVisivel((v) => !v)}
      >
        {visivel ? (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M9.9 4.24A9.5 9.5 0 0 1 12 4c5 0 8.5 4.5 9.5 8a13.2 13.2 0 0 1-2.16 3.19M6.61 6.61A13.5 13.5 0 0 0 2.5 12c1 3.5 4.5 8 9.5 8a9.7 9.7 0 0 0 5.39-1.61" />
            <path d="m2 2 20 20" />
            <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M2.5 12C3.5 8.5 7 4 12 4s8.5 4.5 9.5 8c-1 3.5-4.5 8-9.5 8S3.5 15.5 2.5 12Z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
        )}
      </button>
    </div>
  );
}
