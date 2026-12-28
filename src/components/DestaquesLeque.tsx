"use client";
import { useEffect, useRef, useState } from "react";

// Animação 36 — leque de fotos nos Destaques (removível, ver
// docs/ANIMACOES.md; substitui o carrossel com profundidade 28).
// Cartões reais do catálogo em leque: o central reto e maior, os
// vizinhos inclinados atrás. Arrastar com o dedo ou tocar num cartão
// lateral traz ele ao centro; tocar no central abre o produto.
// O cartão central reaproveita a paralaxe 3D (29): inclina leve
// seguindo o dedo e volta suave ao soltar. Sem autoplay. Sem JS ou
// com prefers-reduced-motion, fica a lista simples rolável (CSS).

export type DestaqueLeque = {
  slug: string;
  nome: string;
  preco: string;
  foto: string;
};

export function DestaquesLeque({ itens }: { itens: DestaqueLeque[] }) {
  const [ativo, setAtivo] = useState(false);
  const [centro, setCentro] = useState(() =>
    Math.min(1, Math.max(0, itens.length - 1))
  );
  const [arrasto, setArrasto] = useState(0);
  const [inclinacao, setInclinacao] = useState({ x: 0, y: 0 });
  const inicioX = useRef<number | null>(null);
  const arrastou = useRef(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setAtivo(true);
  }, []);

  function irPara(indice: number) {
    setCentro(Math.max(0, Math.min(itens.length - 1, indice)));
  }

  function aoPressionar(e: React.PointerEvent) {
    inicioX.current = e.clientX;
    arrastou.current = false;
  }

  function aoMover(e: React.PointerEvent) {
    if (inicioX.current === null) return;
    const dx = e.clientX - inicioX.current;
    if (Math.abs(dx) > 8) arrastou.current = true;
    if (arrastou.current) setArrasto(dx);
    // 29 reaproveitado: o cartão central inclina seguindo o dedo.
    const cartao = (e.target as Element).closest<HTMLElement>(".leque-centro");
    if (cartao) {
      const r = cartao.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      setInclinacao({ x: px * 6, y: py * -6 });
    }
  }

  function aoSoltar() {
    if (inicioX.current !== null && arrastou.current) {
      if (arrasto < -42) irPara(centro + 1);
      else if (arrasto > 42) irPara(centro - 1);
    }
    inicioX.current = null;
    setArrasto(0);
    setInclinacao({ x: 0, y: 0 });
    // O clique que vem logo depois do arrasto não abre produto.
    window.setTimeout(() => { arrastou.current = false; }, 60);
  }

  function aoClicar(e: React.MouseEvent, indice: number) {
    if (!ativo) return;
    if (arrastou.current || indice !== centro) {
      e.preventDefault();
      if (!arrastou.current) irPara(indice);
    }
  }

  return (
    <section className="destaques" aria-label="Destaques da loja">
      <h2 className="destaques-titulo">Destaques</h2>
      <div
        className={`leque${ativo ? " leque-ativo" : ""}${arrasto ? " leque-arrastando" : ""}`}
      >
        <div
          className="leque-palco"
          onPointerDown={ativo ? aoPressionar : undefined}
          onPointerMove={ativo ? aoMover : undefined}
          onPointerUp={ativo ? aoSoltar : undefined}
          onPointerCancel={ativo ? aoSoltar : undefined}
          onPointerLeave={ativo ? () => setInclinacao({ x: 0, y: 0 }) : undefined}
        >
          {itens.map((item, i) => {
            const desloc = i - centro;
            const abs = Math.abs(desloc);
            const estilo: React.CSSProperties = ativo
              ? {
                  transform:
                    `translateX(-50%) translateX(${desloc * 54}%) ` +
                    `translateX(${arrasto * (1 - abs * 0.18)}px) ` +
                    `translateY(${abs * 12}px) rotate(${desloc * 9}deg) ` +
                    `scale(${1 - abs * 0.09})` +
                    (desloc === 0
                      ? ` perspective(700px) rotateY(${inclinacao.x}deg) rotateX(${inclinacao.y}deg)`
                      : ""),
                  opacity: abs > 2 ? 0 : 1 - abs * 0.22,
                  zIndex: 10 - abs,
                  pointerEvents: abs > 2 ? "none" : "auto",
                }
              : {};
            return (
              <a
                key={item.slug}
                className={`leque-cartao${desloc === 0 ? " leque-centro" : ""}`}
                href={`/produto/${item.slug}`}
                style={estilo}
                aria-hidden={ativo && abs > 2 ? true : undefined}
                tabIndex={ativo && abs > 2 ? -1 : undefined}
                onClick={(e) => aoClicar(e, i)}
                draggable={false}
              >
                <img src={item.foto} alt={item.nome} loading="lazy" width={220} height={150} draggable={false} />
                <span className="leque-nome">{item.nome}</span>
                <span className="leque-preco">{item.preco}</span>
              </a>
            );
          })}
        </div>
        {ativo && (
          <div className="leque-controles">
            <button
              type="button"
              className="leque-seta"
              aria-label="Destaque anterior"
              disabled={centro === 0}
              onClick={() => irPara(centro - 1)}
            >
              ‹
            </button>
            <div className="leque-pontinhos">
              {itens.map((item, i) => (
                <button
                  key={item.slug}
                  type="button"
                  className={`leque-pontinho${i === centro ? " ativo" : ""}`}
                  aria-label={`Ver destaque: ${item.nome}`}
                  aria-current={i === centro || undefined}
                  onClick={() => irPara(i)}
                />
              ))}
            </div>
            <button
              type="button"
              className="leque-seta"
              aria-label="Próximo destaque"
              disabled={centro === itens.length - 1}
              onClick={() => irPara(centro + 1)}
            >
              ›
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
