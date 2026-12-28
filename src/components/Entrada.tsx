"use client";
import { useEffect, useRef, useState } from "react";
import { loja } from "@/config/loja";

// Animação 35 — intro de carregamento temática (removível, ver
// docs/ANIMACOES.md; substitui a 20, entrada em vídeo, removida a
// pedido do Gustavo em 28/12/2026: nada de vídeo na abertura).
// Ao abrir a página (uma vez por sessão, só na inicial): a foto real do bolo de pote
// da loja vai sendo revelada em faixas de baixo para cima, como
// enchendo em camadas — massa, creme, massa, cobertura com coco — a logo real da loja surgindo acima, o nome
// da loja e uma barrinha de progresso em calda (vermelho→dourado),
// tudo na paleta da loja e sobre fundo marrom com textura xadrez
// sutil e brilho quente (nunca cor sólida chapada, nada genérico).
// O cardápio inteiro já está carregado por baixo, sem delay de
// produtos; ao fim (~4,4 s, com calma) ou ao toque, a animação sobe
// revelando o cardápio: o pote se desfaz devagar (~1,5 s) e a logo
// voa da posição central até a lateral do hero (FLIP medindo os dois
// retângulos), pousando exatamente sobre a .hero-logo — que fica
// invisível até o pouso, sem logo duplicada — e dali segue subindo e
// descendo com a animação logo-flutua que já existe no cardápio.
// prefers-reduced-motion: a intro nem aparece (ver Abertura.tsx).
// Só transform/opacity; leve no celular.

const DURACAO_MS = 4400;
// Dissolução do pote/overlay um pouquinho mais devagar (pedido do
// Gustavo) e voo da logo até a lateral dentro dessa janela.
const SAIDA_MS = 1550;
// Grãos (granulado) que caem de cima quando o pote já completou.
const GRAOS = [
  { x: 16, atraso: 3.95, cor: "#3d2110", giro: 24 },
  { x: 28, atraso: 4.05, cor: "#fdf3e3", giro: -32 },
  { x: 40, atraso: 4.0, cor: "#3d2110", giro: 58 },
  { x: 52, atraso: 4.12, cor: "#e8b34b", giro: -18 },
  { x: 64, atraso: 3.98, cor: "#3d2110", giro: 41 },
  { x: 76, atraso: 4.15, cor: "#fdf3e3", giro: -55 },
  { x: 22, atraso: 4.18, cor: "#e8b34b", giro: -24 },
  { x: 46, atraso: 4.22, cor: "#3d2110", giro: 33 },
  { x: 58, atraso: 4.1, cor: "#fdf3e3", giro: -44 },
  { x: 84, atraso: 4.02, cor: "#3d2110", giro: 19 },
];
const VOO_MS = 1050;
const VOO_ATRASO_MS = 60;

export function Entrada({ aoTerminar }: { aoTerminar: () => void }) {
  const [saindo, setSaindo] = useState(false);
  const saiu = useRef(false);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    const pendentes = timers.current;
    pendentes.push(window.setTimeout(sair, DURACAO_MS));
    return () => {
      pendentes.forEach((t) => window.clearTimeout(t));
      // Sair da página no meio da intro não pode deixar a rolagem
      // travada nem a logo do hero invisível ao voltar (bug 28/12).
      document.documentElement.classList.remove("com-intro");
      document.body.style.overflow = "";
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 35. Logo voa para a lateral: um clone fixo da logo da intro é
  // animado (FLIP) até o retângulo exato da .hero-logo do cardápio.
  // A logo do hero (e a do cabeçalho) fica invisível enquanto
  // `com-intro` está no <html>; no pouso, a classe sai e o clone é
  // removido no mesmo frame — troca sem salto nem duplicação — e a
  // logo do cardápio segue com o sobe/desce (logo-flutua) dela.
  function voarLogoParaLateral() {
    const origem = document.querySelector<HTMLElement>(".entrada-logo");
    const destino = document.querySelector<HTMLElement>(".hero-logo");
    if (!origem || !destino) {
      document.documentElement.classList.remove("com-intro");
      return;
    }
    const de = origem.getBoundingClientRect();
    const para = destino.getBoundingClientRect();
    if (!de.width || !para.width) {
      document.documentElement.classList.remove("com-intro");
      return;
    }
    const clone = origem.cloneNode() as HTMLImageElement;
    clone.removeAttribute("class");
    clone.setAttribute("aria-hidden", "true");
    Object.assign(clone.style, {
      position: "fixed",
      left: `${de.left}px`,
      top: `${de.top}px`,
      width: `${de.width}px`,
      height: `${de.height}px`,
      margin: "0",
      borderRadius: "50%",
      objectFit: "contain",
      boxShadow:
        "0 0 0 3px rgba(232,179,75,.85), 0 0 0 6px rgba(122,31,43,.55)",
      filter: "drop-shadow(0 16px 38px rgba(0,0,0,.55))",
      zIndex: "130",
      pointerEvents: "none",
      transformOrigin: "center",
    });
    document.body.appendChild(clone);
    // A logo original some no mesmo instante em que o clone nasce
    // sobre ela; quem voa é só o clone, fora do overlay que dissolve.
    const wrap = origem.closest<HTMLElement>(".entrada-logo-wrap");
    if (wrap) wrap.style.opacity = "0";

    const dx = para.left + para.width / 2 - (de.left + de.width / 2);
    const dy = para.top + para.height / 2 - (de.top + de.height / 2);
    const escala = para.width / de.width;
    const opacidadeInicial =
      Number(getComputedStyle(origem).opacity) || 1;
    const voo = clone.animate(
      [
        { transform: "translate(0px, 0px) scale(1)", opacity: opacidadeInicial },
        {
          transform: `translate(${dx * 0.55}px, ${dy * 0.55 - 20}px) scale(${(1 + escala) / 2})`,
          opacity: 1,
          offset: 0.55,
        },
        {
          transform: `translate(${dx}px, ${dy}px) scale(${escala})`,
          opacity: 1,
        },
      ],
      {
        duration: VOO_MS,
        delay: VOO_ATRASO_MS,
        easing: "cubic-bezier(.45,0,.25,1)",
        fill: "both",
      }
    );
    let pousou = false;
    const pousar = () => {
      if (pousou) return;
      pousou = true;
      // Revela a logo do cardápio e remove o clone no mesmo frame.
      document.documentElement.classList.remove("com-intro");
      clone.remove();
    };
    voo.onfinish = pousar;
    // Rede de segurança se a animação for interrompida.
    window.setTimeout(pousar, VOO_ATRASO_MS + VOO_MS + 250);
  }

  function sair() {
    if (saiu.current) return;
    saiu.current = true;
    // Mede e lança o voo antes de o overlay começar a se desfazer.
    voarLogoParaLateral();
    setSaindo(true);
    // 35. Cardápio entra devagar e fluido enquanto o overlay sai.
    // `com-intro` só sai no pouso da logo (ver voarLogoParaLateral),
    // para a logo do cardápio não aparecer antes de a voadora chegar.
    document.body.classList.add("intro-abrindo");
    window.setTimeout(() => {
      aoTerminar();
      window.setTimeout(() => document.body.classList.remove("intro-abrindo"), 500);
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
          {/* Volta à intro animada original (camadas subindo uma a
              uma, tampa e granulado), mas com textura de verdade:
              cada camada usa recorte da foto real do bolo de pote
              da loja, em vez de cor chapada de desenho. */}
          <div className="entrada-tampa" />
          <div className="entrada-pote">
            <div className="entrada-camada entrada-camada-massa entrada-camada-1" />
            <div className="entrada-camada entrada-camada-creme entrada-camada-2" />
            <div className="entrada-camada entrada-camada-massa entrada-camada-3" />
            <div className="entrada-camada entrada-camada-cobertura entrada-camada-4" />
            {GRAOS.map((g, i) => (
              <span
                key={i}
                className="entrada-granulado"
                style={{
                  left: `${g.x}%`,
                  background: g.cor,
                  animationDelay: `${g.atraso - 0.55}s`,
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
