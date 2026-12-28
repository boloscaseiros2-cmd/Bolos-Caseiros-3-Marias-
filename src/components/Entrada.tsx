"use client";
import { useEffect, useRef, useState } from "react";
import { loja } from "@/config/loja";

// Animação 35 — intro de carregamento temática (removível, ver
// docs/ANIMACOES.md; substitui a 20, entrada em vídeo, removida a
// pedido do Gustavo em 28/12/2026: nada de vídeo na abertura).
// Ao abrir a página (uma vez por sessão, só na inicial): um pote de
// vidro desenhado em CSS vai enchendo em camadas — massa de
// chocolate, creme, massa, cobertura escorrendo — com granulado
// caindo dentro do pote, a logo real da loja surgindo acima, o nome
// da loja e uma barrinha de progresso em calda (vermelho→dourado),
// tudo na paleta da loja e sobre fundo marrom com textura xadrez
// sutil e brilho quente (nunca cor sólida chapada, nada genérico).
// O cardápio inteiro já está carregado por baixo, sem delay de
// produtos; ao fim (~2,4 s) ou ao toque, a tampa sobe, o overlay sai
// com fluidez e o cardápio entra devagar (fade + subida leve, classe
// intro-abrindo no body). prefers-reduced-motion: a intro nem aparece
// (ver Abertura.tsx). Só transform/opacity; leve no celular.

const DURACAO_MS = 2400;
const SAIDA_MS = 750;

// Granulado dentro do pote: poucos, determinísticos, cores da paleta.
const GRANULADO = [
  { x: 18, atraso: 1.55, cor: "#e5484d", giro: 24 },
  { x: 30, atraso: 1.7, cor: "#e8b34b", giro: -32 },
  { x: 42, atraso: 1.62, cor: "#fdf3e3", giro: 58 },
  { x: 54, atraso: 1.8, cor: "#dd8446", giro: -18 },
  { x: 66, atraso: 1.58, cor: "#e5484d", giro: 41 },
  { x: 76, atraso: 1.86, cor: "#e8b34b", giro: -55 },
  { x: 24, atraso: 1.95, cor: "#fdf3e3", giro: -24 },
  { x: 48, atraso: 2.0, cor: "#e5484d", giro: 33 },
  { x: 60, atraso: 1.92, cor: "#fdf3e3", giro: -44 },
  { x: 84, atraso: 1.75, cor: "#dd8446", giro: 19 },
];

export function Entrada({ aoTerminar }: { aoTerminar: () => void }) {
  const [saindo, setSaindo] = useState(false);
  const saiu = useRef(false);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    const pendentes = timers.current;
    pendentes.push(window.setTimeout(sair, DURACAO_MS));
    return () => pendentes.forEach((t) => window.clearTimeout(t));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function sair() {
    if (saiu.current) return;
    saiu.current = true;
    setSaindo(true);
    // 35. Cardápio entra devagar e fluido enquanto o overlay sai.
    document.body.classList.add("intro-abrindo");
    window.setTimeout(() => {
      aoTerminar();
      window.setTimeout(() => document.body.classList.remove("intro-abrindo"), 400);
    }, SAIDA_MS);
  }

  return (
    <div
      className={`entrada${saindo ? " entrada-saindo" : ""}`}
      role="dialog"
      aria-label={`${loja.nome} — carregando o cardápio`}
      onClick={sair}
    >
      <div className="entrada-fundo" aria-hidden="true" />
      <div className="entrada-luz" aria-hidden="true" />
      <span className="entrada-orbe entrada-orbe-a" aria-hidden="true" />
      <span className="entrada-orbe entrada-orbe-b" aria-hidden="true" />
      <div className="entrada-conteudo">
        <div className="entrada-logo-wrap" aria-hidden="true">
          {/* Logo real da loja (config), surgindo acima do pote. */}
          <img
            className="entrada-logo"
            src={loja.logo}
            alt=""
            width={104}
            height={104}
            decoding="async"
          />
          <span className="entrada-brilho" />
        </div>

        <div className="entrada-pote-cena" aria-hidden="true">
          <span className="entrada-led" />
          <div className="entrada-tampa" />
          <div className="entrada-pote">
            <div className="entrada-camada entrada-camada-massa entrada-camada-1" />
            <div className="entrada-camada entrada-camada-creme entrada-camada-2" />
            <div className="entrada-camada entrada-camada-massa entrada-camada-3" />
            <div className="entrada-camada entrada-camada-cobertura entrada-camada-4">
              <span className="entrada-gota entrada-gota-a" />
              <span className="entrada-gota entrada-gota-b" />
              <span className="entrada-gota entrada-gota-c" />
              <span className="entrada-gota entrada-gota-d" />
            </div>
            {GRANULADO.map((g, i) => (
              <span
                key={i}
                className="entrada-granulado"
                style={{
                  left: `${g.x}%`,
                  background: g.cor,
                  animationDelay: `${g.atraso}s`,
                  ["--giro" as string]: `${g.giro}deg`,
                }}
              />
            ))}
            <span className="entrada-vidro-brilho" />
          </div>
          <span className="entrada-pote-sombra" />
        </div>

        <div className="entrada-textos">
          <p className="entrada-nome">{loja.nome}</p>
          <p className="entrada-montando">Montando as camadas do seu bolo de pote…</p>
        </div>

        <div className="entrada-progresso" aria-hidden="true">
          <span className="entrada-progresso-calda" />
        </div>
        <p className="entrada-toque" aria-hidden="true">Toque para entrar</p>
      </div>
    </div>
  );
}
