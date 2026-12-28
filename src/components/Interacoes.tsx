"use client";
import { useEffect } from "react";

const ALVOS = ".botao, .chip, .menu a, .menu-botao, .contador button, .card-link, .carrinho-atalho";

// Microinterações fluidas: onda no toque, catálogo já pronto ao abrir
// (sem revelação/delay ao rolar),
// trilho de categorias marcando a seção visível e leve parallax no hero.
// Tudo desligado para quem prefere movimento reduzido.
export function Interacoes() {
  // Textarea do cliente (observação etc.): sem redimensionar na mão,
  // tamanho inicial fixo (rows) que cresce sozinho com o texto até o
  // teto de 180px; só depois do teto rola por dentro.
  useEffect(() => {
    const TETO = 180;
    const ajustar = (t: HTMLTextAreaElement) => {
      if (!t.dataset.alturaInicial && t.offsetHeight > 0)
        t.dataset.alturaInicial = String(t.offsetHeight);
      const inicial = Number(t.dataset.alturaInicial || 0);
      t.style.height = "auto";
      const precisa = t.scrollHeight + 2;
      t.style.height = `${Math.min(Math.max(inicial, precisa), TETO)}px`;
      t.style.overflowY = precisa > TETO ? "auto" : "hidden";
    };
    const preparar = () =>
      document.querySelectorAll<HTMLTextAreaElement>("textarea").forEach(ajustar);
    preparar();
    const aoDigitar = (e: Event) => {
      const t = e.target;
      if (t instanceof HTMLTextAreaElement) ajustar(t);
    };
    document.addEventListener("input", aoDigitar);
    const obs = new MutationObserver(preparar);
    obs.observe(document.body, { childList: true, subtree: true });
    return () => { document.removeEventListener("input", aoDigitar); obs.disconnect(); };
  }, []);

  useEffect(() => {
    const reduzido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const moverPilulaRef: { current: ((a: HTMLAnchorElement) => void) | null } = { current: null };

    const aoTocar = (e: PointerEvent) => {
      if (reduzido) return;
      const alvo = (e.target as Element).closest<HTMLElement>(ALVOS);
      if (!alvo) return;
      const r = alvo.getBoundingClientRect();
      const tam = Math.max(r.width, r.height) * 2;
      const onda = document.createElement("span");
      onda.className = "onda";
      onda.setAttribute("aria-hidden", "true");
      onda.style.width = onda.style.height = `${tam}px`;
      onda.style.left = `${e.clientX - r.left - tam / 2}px`;
      onda.style.top = `${e.clientY - r.top - tam / 2}px`;
      alvo.appendChild(onda);
      window.setTimeout(() => onda.remove(), 500);
    };
    document.addEventListener("pointerdown", aoTocar);

    // Altura real do cabeçalho fixo, para o trilho parar logo abaixo dele.
    const cabecalho = document.querySelector<HTMLElement>(".cabecalho");
    const alturaCabecalho = () => cabecalho?.offsetHeight ?? 0;
    const medir = new ResizeObserver(() => {
      document.documentElement.style.setProperty("--cabecalho-altura", `${alturaCabecalho()}px`);
    });
    if (cabecalho) medir.observe(cabecalho);

    // Sem transição entre páginas: navegação normal e rápida.
    // Só a categoria do trilho desce devagar até a seção (~950ms).
    const aoClicarLink = (e: MouseEvent) => {
      const ancora = (e.target as Element).closest<HTMLAnchorElement>('.trilho a[href^="#"]');
      if (ancora && !reduzido) {
        // Resposta imediata ao toque (mobile): pílula já desliza para a
        // categoria tocada, sem esperar a rolagem chegar na seção.
        document.querySelectorAll<HTMLAnchorElement>(".trilho a").forEach((a) =>
          a.classList.toggle("ativo", a === ancora));
        moverPilulaRef.current?.(ancora);
        ancora.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
        const alvo = document.querySelector(ancora.getAttribute("href")!);
        if (alvo) {
          e.preventDefault();
          const destino = alvo.getBoundingClientRect().top + window.scrollY - alturaCabecalho() - 76;
          const comeco = window.scrollY;
          const t0 = performance.now();
          const passo = (t: number) => {
            const k = Math.max(0, Math.min(1, (t - t0) / 950));
            const suave = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
            window.scrollTo({ top: comeco + (destino - comeco) * suave, behavior: "instant" as ScrollBehavior });
            if (k < 1) requestAnimationFrame(passo);
          };
          requestAnimationFrame(passo);
        }
      }
    };
    document.addEventListener("click", aoClicarLink, true);

    if (reduzido) return () => { document.removeEventListener("pointerdown", aoTocar); document.removeEventListener("click", aoClicarLink, true); medir.disconnect(); };

    // 2. Pílula que desliza entre as categorias do trilho.
    const trilho = document.querySelector<HTMLElement>(".trilho");
    let pilula: HTMLElement | null = null;
    if (trilho) {
      pilula = document.createElement("span");
      pilula.className = "trilho-pilula";
      pilula.setAttribute("aria-hidden", "true");
      trilho.prepend(pilula);
      trilho.classList.add("com-pilula");
    }
    const moverPilula = (a: HTMLAnchorElement) => {
      if (!pilula) return;
      pilula.style.height = `${a.offsetHeight}px`;
      pilula.style.transform = `translate(${a.offsetLeft}px, ${a.offsetTop}px) scaleX(${a.offsetWidth / 100})`;
      pilula.style.opacity = "1";
    };
    moverPilulaRef.current = moverPilula;

    // Trilho de categorias: marca a seção que está na tela.
    const marcar = new IntersectionObserver(
      (entradas) => {
        for (const entrada of entradas) {
          if (!entrada.isIntersecting) continue;
          const id = (entrada.target as HTMLElement).id;
          document.querySelectorAll<HTMLAnchorElement>(".trilho a").forEach((a) => {
            const ativo = a.getAttribute("href") === `#${id}`;
            a.classList.toggle("ativo", ativo);
            if (ativo) { moverPilula(a); a.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" }); }
          });
        }
      },
      { rootMargin: "-30% 0px -55% 0px" },
    );

    // Prepara o que já está na página e o que entrar depois (troca de rota, busca).
    const preparar = (raiz: ParentNode) => {
      raiz.querySelectorAll<HTMLElement>(".grupo[id]").forEach((sec) => marcar.observe(sec));
    };
    preparar(document);
    const novidades = new MutationObserver((mudancas) => {
      for (const m of mudancas) {
        m.addedNodes.forEach((n) => {
          if (n instanceof HTMLElement && n.parentElement) preparar(n.parentElement);
        });
      }
    });
    const conteudo = document.getElementById("conteudo");
    if (conteudo) novidades.observe(conteudo, { childList: true, subtree: true });

    // Parallax discreto da logo do hero ao rolar.
    let quadro = 0;
    const aoRolar = () => {
      cancelAnimationFrame(quadro);
      quadro = requestAnimationFrame(() => {
        const logo = document.querySelector<HTMLElement>(".hero-logo");
        if (logo) logo.style.translate = `0 ${Math.min(window.scrollY * 0.08, 26)}px`;
      });
    };
    window.addEventListener("scroll", aoRolar, { passive: true });

    return () => {
      document.removeEventListener("pointerdown", aoTocar);
      document.removeEventListener("click", aoClicarLink, true);
      medir.disconnect();
      novidades.disconnect();
      marcar.disconnect();
      window.removeEventListener("scroll", aoRolar);
      cancelAnimationFrame(quadro);
    };
  }, []);

  // ===== Efeitos 24–30 (28/12/2026, ver docs/ANIMACOES.md) =====
  useEffect(() => {
    const reduzido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const limpezas: Array<() => void> = [];

    // 24. Scroll que enche: barra fina no topo enche conforme rola.
    const barra = document.createElement("div");
    barra.className = "progresso-scroll";
    barra.setAttribute("aria-hidden", "true");
    document.body.appendChild(barra);
    const encher = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      barra.style.transform = `scaleX(${max > 0 ? Math.min(1, window.scrollY / max) : 0})`;
    };
    encher();
    window.addEventListener("scroll", encher, { passive: true });
    limpezas.push(() => { window.removeEventListener("scroll", encher); barra.remove(); });

    // 30. Pilha de avisos: "adicionado" empilha no canto, toque abre o carrinho.
    const pilha = document.createElement("div");
    pilha.className = "pilha-avisos";
    document.body.appendChild(pilha);
    const aoAdicionar = (e: Event) => {
      const nome = (e as CustomEvent<{ nome?: string }>).detail?.nome ?? "Produto";
      const aviso = document.createElement("a");
      aviso.className = "aviso-pilha";
      aviso.href = "/carrinho";
      aviso.textContent = `${nome} no carrinho — ver`;
      pilha.appendChild(aviso);
      while (pilha.children.length > 3) pilha.firstElementChild?.remove();
      window.setTimeout(() => { aviso.classList.add("saindo"); window.setTimeout(() => aviso.remove(), 300); }, 2600);
    };
    window.addEventListener("cardapio:adicionar", aoAdicionar);
    limpezas.push(() => { window.removeEventListener("cardapio:adicionar", aoAdicionar); pilha.remove(); });

    if (!reduzido) {
      // 25. Texto que se decifra: título do hero resolve letra a letra, 1x.
      const titulo = document.querySelector<HTMLElement>(".hero-titulo");
      if (titulo && !titulo.dataset.decifrado) {
        titulo.dataset.decifrado = "1";
        const final = titulo.textContent ?? "";
        const letras = "abcçdefghijlmnoprstuv";
        let passo = 0;
        const timer = window.setInterval(() => {
          passo += 1;
          titulo.textContent = final.split("").map((c, i) =>
            c === " " || i < passo ? c : letras[Math.floor(Math.random() * letras.length)]).join("");
          if (passo >= final.length) { titulo.textContent = final; window.clearInterval(timer); }
        }, 45);
        limpezas.push(() => { window.clearInterval(timer); titulo.textContent = final; });
      }

      // 26. Modo lanterna + 27. tema que escorre (calda) no hero.
      const hero = document.querySelector<HTMLElement>(".hero");
      if (hero) {
        const luz = document.createElement("span");
        luz.className = "hero-lanterna";
        luz.setAttribute("aria-hidden", "true");
        hero.appendChild(luz);
        const calda = document.createElement("span");
        calda.className = "hero-calda";
        calda.setAttribute("aria-hidden", "true");
        hero.appendChild(calda);
        const moverLuz = (e: PointerEvent) => {
          const r = hero.getBoundingClientRect();
          luz.style.setProperty("--lx", `${e.clientX - r.left}px`);
          luz.style.setProperty("--ly", `${e.clientY - r.top}px`);
          luz.style.opacity = "1";
        };
        const apagarLuz = () => { luz.style.opacity = "0"; };
        hero.addEventListener("pointermove", moverLuz);
        hero.addEventListener("pointerdown", moverLuz);
        hero.addEventListener("pointerleave", apagarLuz);
        limpezas.push(() => {
          hero.removeEventListener("pointermove", moverLuz);
          hero.removeEventListener("pointerdown", moverLuz);
          hero.removeEventListener("pointerleave", apagarLuz);
          luz.remove(); calda.remove();
        });
      }

      // 28. Carrossel com profundidade: centro cresce, lados giram.
      const trilhoDest = document.querySelector<HTMLElement>(".destaques-trilho");
      if (trilhoDest) {
        const profundidade = () => {
          const centro = trilhoDest.getBoundingClientRect().left + trilhoDest.clientWidth / 2;
          trilhoDest.querySelectorAll<HTMLElement>(".destaque").forEach((item) => {
            const r = item.getBoundingClientRect();
            const dist = Math.max(-1, Math.min(1, (r.left + r.width / 2 - centro) / trilhoDest.clientWidth));
            item.style.transform = `perspective(700px) rotateY(${dist * -28}deg) scale(${1 - Math.abs(dist) * 0.14})`;
            item.style.opacity = String(1 - Math.abs(dist) * 0.35);
          });
        };
        profundidade();
        trilhoDest.addEventListener("scroll", profundidade, { passive: true });
        limpezas.push(() => trilhoDest.removeEventListener("scroll", profundidade));
      }

      // 29. Paralaxe 3D: card inclina para o ponto do toque.
      const inclinar = (e: PointerEvent) => {
        const card = (e.target as Element).closest<HTMLElement>(".card");
        if (!card) return;
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        card.style.transform = `perspective(600px) rotateY(${px * 7}deg) rotateX(${py * -7}deg)`;
      };
      const desinclinar = () => {
        document.querySelectorAll<HTMLElement>(".card").forEach((c) => { c.style.transform = ""; });
      };
      document.addEventListener("pointerdown", inclinar);
      document.addEventListener("pointerup", desinclinar);
      document.addEventListener("pointercancel", desinclinar);
      limpezas.push(() => {
        document.removeEventListener("pointerdown", inclinar);
        document.removeEventListener("pointerup", desinclinar);
        document.removeEventListener("pointercancel", desinclinar);
        desinclinar();
      });
    }
    return () => limpezas.forEach((f) => f());
  }, []);
  return null;
}
