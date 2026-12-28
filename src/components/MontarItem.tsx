"use client";
import { useState } from "react";
import { gruposDe, precoComExtras, type Escolhas, type Grupo } from "@/data/adicionais";
import { exemploObservacao } from "@/data/catalogo";
import { LIMITE_OBSERVACAO, formatarMoeda } from "@/lib/entrega";

// Montagem do item: opções/complementos,
// campo "Alguma observação?" (até 250 caracteres) em TODOS os produtos,
// seletor de quantidade e botão com o valor ("R$ X | ADICIONAR").
export function MontarItem({ produto, grupos: gruposProp }: {
  produto: { slug: string; nome: string; preco: number | null; categoria: string; foto?: string | null };
  grupos?: Grupo[]; // grupos de src/data/adicionais.ts (padrão: gruposDe)
}) {
  const grupos = gruposProp ?? gruposDe(produto.slug, produto.categoria);
  const [escolhas, setEscolhas] = useState<Escolhas>({});
  const [adicionado, setAdicionado] = useState(false);
  const [obs, setObs] = useState("");
  const [quantidade, setQuantidade] = useState(1);
  // Texto do campo de quantidade separado do número: dá para apagar e
  // digitar outro valor sem o campo remontar e perder o foco (o
  // key={quantidade} antigo remontava o input a cada tecla).
  const [qtdTexto, setQtdTexto] = useState("1");
  const definirQuantidade = (q: number) => {
    const valor = Math.min(99, Math.max(1, Math.floor(q) || 1));
    setQuantidade(valor);
    setQtdTexto(String(valor));
  };

  // Toda opção/complemento é
  // liga/desliga — tocou, seleciona; tocou de novo na mesma, desmarca,
  // podendo ficar nenhuma escolhida, inclusive nos grupos de escolha
  // única. O preço recalcula na hora (precoComExtras). Os mínimos
  // obrigatórios que já existem nos dados (g.min > 0) continuam
  // valendo para adicionar: sem o mínimo, "falta" bloqueia o botão.
  // Os máximos continuam respeitados aqui e no servidor (preco.ts).
  const marcar = (id: string, nome: string, tipo: string, max: number) => {
    setEscolhas((atual) => {
      const atuais = atual[id] ?? [];
      if (atuais.includes(nome)) return { ...atual, [id]: atuais.filter((x) => x !== nome) };
      if (tipo === "unica") return { ...atual, [id]: [nome] };
      if (atuais.length >= max) return atual;
      return { ...atual, [id]: [...atuais, nome] };
    });
  };

  const montagem = grupos.flatMap((g) => escolhas[g.id] ?? []);
  const total = precoComExtras(produto.preco, grupos, escolhas);
  const falta = grupos.find((g) => (escolhas[g.id] ?? []).length < g.min);

  function adicionar(e: React.MouseEvent<HTMLButtonElement>) {
    if (falta) return;
    // Bolinha com a quantidade voa do botão até o carrinho no topo.
    const destino = document.querySelector(".carrinho-atalho");
    if (destino && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const r = e.currentTarget.getBoundingClientRect();
      const d = destino.getBoundingClientRect();
      const bolinha = document.createElement("span");
      bolinha.className = "bolinha-carrinho";
      bolinha.textContent = String(quantidade);
      bolinha.setAttribute("aria-hidden", "true");
      bolinha.style.left = `${r.left + r.width / 2 - 16}px`;
      bolinha.style.top = `${r.top - 16}px`;
      document.body.appendChild(bolinha);
      const dx = d.left + d.width / 2 - (r.left + r.width / 2);
      const dy = d.top + d.height / 2 - r.top;
      bolinha.animate([
        { transform: "translate(0,0) scale(1)", opacity: 1 },
        { transform: `translate(${dx * 0.55}px, ${dy * 0.75 - 70}px) scale(1.15)`, opacity: 1, offset: 0.55 },
        { transform: `translate(${dx}px, ${dy}px) scale(0.45)`, opacity: 0.9 },
      ], { duration: 750, easing: "cubic-bezier(.22,1,.36,1)" }).onfinish = () => bolinha.remove();
    }
    window.dispatchEvent(new CustomEvent("cardapio:adicionar", {
      detail: { slug: produto.slug, nome: produto.nome, preco: total, montagem, obs: obs.trim(), quantidade, foto: produto.foto ?? null },
    }));
    setAdicionado(true);
    window.setTimeout(() => setAdicionado(false), 1400);
  }

  return (
    <div className="montar">
      {grupos.map((g) => (
        <fieldset className="montar-grupo" key={g.id}>
          <legend>{g.titulo}{g.min > 0 ? " *" : ""}</legend>
          <p className="montar-dica">
            {g.max > 1 ? `Escolha até ${g.max}` : "Escolha 1"}
            {g.min > 0 ? " (obrigatório)" : ""} · toque de novo para desmarcar
          </p>
          <div className="montar-opcoes">
            {g.opcoes.map((o) => (
              <label className="montar-opcao" key={o.nome}>
                {/* Checkbox em todos os grupos (inclusive escolha única):
                    radio não desmarca ao tocar de novo. O limite de 1
                    dos grupos "unica" é garantido em marcar(). */}
                <input
                  type="checkbox"
                  name={g.id}
                  checked={(escolhas[g.id] ?? []).includes(o.nome)}
                  onChange={() => marcar(g.id, o.nome, g.tipo, g.max)}
                />
                <span className="opcao-check" aria-hidden="true"><svg viewBox="0 0 12 12"><path d="M2 6.5 4.8 9 10 3" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/></svg></span>
                <span>{o.nome}{o.preco ? ` (+ ${formatarMoeda(o.preco)})` : ""}</span>
              </label>
            ))}
          </div>
        </fieldset>
      ))}

      <div className="obs-item">
        <label className="rotulo" htmlFor="obs-montar">Alguma observação?</label>
        <textarea id="obs-montar" className="campo" rows={2} value={obs} maxLength={LIMITE_OBSERVACAO}
          placeholder={exemploObservacao(produto.slug, produto.categoria)} onChange={(e) => setObs(e.target.value)} />
        <p className="ajuda contador-obs" aria-live="polite">{obs.length} / {LIMITE_OBSERVACAO}</p>
      </div>

      {montagem.length > 0 ? (
        <p className="montar-resumo">Suas escolhas: {montagem.join(" · ")}</p>
      ) : null}
      {falta ? (
        <p className="montar-dica" role="status">
          {falta.min > 1
            ? `Escolha pelo menos ${falta.min} em “${falta.titulo}” para continuar.`
            : `Escolha em “${falta.titulo}” para continuar.`}
        </p>
      ) : null}

      <div className="acoes-produto">
        <div className="contador" aria-label="Quantidade">
          <button type="button" aria-label="Diminuir quantidade"
            onClick={() => definirQuantidade(quantidade - 1)}>−</button>
          <input className="campo-qtd" type="number" min={1} max={99} inputMode="numeric" aria-label="Quantidade"
            value={qtdTexto}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => {
              const texto = e.target.value.replace(/\D/g, "");
              setQtdTexto(texto);
              const valor = Number(texto);
              if (valor >= 1) setQuantidade(Math.min(99, valor));
            }}
            onBlur={() => setQtdTexto(String(quantidade))} />
          <button type="button" aria-label="Aumentar quantidade"
            onClick={() => definirQuantidade(quantidade + 1)}>+</button>
        </div>
        <button type="button" className={`botao botao-principal botao-adicionar${adicionado ? " adicionou" : ""}`} onClick={adicionar} disabled={Boolean(falta)}>
          {adicionado ? <><svg className="check-desenha" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5 L9.5 18 L20 6" /></svg> Adicionado!</> : total !== null ? `${formatarMoeda(total * quantidade)} | Adicionar` : "Adicionar ao carrinho"}
        </button>
      </div>
      <p className="feedback" role="status" aria-live="polite">
        {adicionado ? `${quantidade}× ${produto.nome} foi adicionado ao carrinho.` : ""}
      </p>
    </div>
  );
}
