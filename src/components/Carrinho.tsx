"use client";
import { useEffect, useRef, useState, useCallback } from "react";
import Link from "next/link";
import { exemploObservacao, formatarPreco } from "@/data/catalogo";
import { revalidarItens } from "@/lib/preco";
import { fotoDe } from "@/lib/fotos";
import { FotoProduto } from "@/components/FotoProduto";
import { confirmar } from "@/components/Confirmar";
import { tocarSom } from "@/lib/sons";

const CHAVE = "cardapio:carrinho";
export const LIMITE_OBS_ITEM = 250;

export type ItemCarrinho = {
  id: string;
  slug: string;
  nome: string;
  preco: number | null;
  quantidade: number;
  obs: string;
  montagem?: string[];
  foto?: string | null;
};

// Item guardado no aparelho, só conferido de forma (slug/nome/
// quantidade/opções). Nome e preço guardados são só exibição: ao
// abrir, useCarrinho recalcula tudo do catálogo (banco via
// /api/catalogo, fallback código) e o servidor recalcula de novo no
// pedido — produto novo/editado/pausado nunca some nem fica com
// preço velho por causa do que estava guardado.
function itemGuardado(bruto: unknown): ItemCarrinho[] {
  if (!bruto || typeof bruto !== "object" || Array.isArray(bruto)) return [];
  const x = bruto as Record<string, unknown>;
  if (typeof x.slug !== "string" || !x.slug || x.slug.length > 120) return [];
  const quantidade = Math.floor(Number(x.quantidade));
  return [{
    id: typeof x.id === "string" && x.id ? x.id : x.slug,
    slug: x.slug,
    nome: typeof x.nome === "string" ? x.nome.slice(0, 120) : x.slug,
    preco: typeof x.preco === "number" && Number.isFinite(x.preco) && x.preco >= 0
      ? x.preco
      : null,
    quantidade: Number.isFinite(quantidade)
      ? Math.min(99, Math.max(1, quantidade))
      : 1,
    obs: typeof x.obs === "string" ? x.obs.slice(0, 250) : "",
    montagem: Array.isArray(x.montagem)
      ? x.montagem.filter((n): n is string => typeof n === "string").slice(0, 500)
      : [],
    foto: typeof x.foto === "string" ? x.foto : null,
  }];
}

function ler(): ItemCarrinho[] {
  if (typeof window === "undefined") return [];
  try {
    const bruto = window.localStorage.getItem(CHAVE);
    if (!bruto) return [];
    const dados = JSON.parse(bruto);
    return Array.isArray(dados) ? dados.flatMap(itemGuardado) : [];
  } catch {
    return [];
  }
}

export function substituirItens(itens: ItemCarrinho[]) {
  gravar(itens);
}

function gravar(itens: ItemCarrinho[]) {
  window.localStorage.setItem(CHAVE, JSON.stringify(itens));
  window.dispatchEvent(new Event("cardapio:carrinho-mudou"));
}

function adicionarItem(novo: { slug: string; nome: string; preco: number | null; obs?: string; montagem?: string[]; quantidade?: number; foto?: string | null }) {
  const atual = ler();
  const obs = novo.obs ?? "";
  const montagem = novo.montagem ?? [];
  const chave = (x: { obs: string; montagem?: string[] }) => `${(x.montagem ?? []).join("|")}::${x.obs}`;
  const i = atual.findIndex((x) => x.slug === novo.slug && chave(x) === chave({ obs, montagem }));
  const qtd = Math.max(1, Math.floor(novo.quantidade ?? 1));
  if (i >= 0) atual[i].quantidade += qtd;
  else atual.push({ slug: novo.slug, nome: novo.nome, preco: novo.preco, obs, montagem, foto: novo.foto ?? fotoDe(novo.slug), id: `${novo.slug}-${Date.now()}`, quantidade: qtd });
  gravar(atual);
}

export function useCarrinho() {
  const [itens, setItens] = useState<ItemCarrinho[]>([]);
  const [carregado, setCarregado] = useState(false);

  useEffect(() => {
    setItens(ler());
    setCarregado(true);
    // Recalcula os itens guardados do catálogo atual (banco via
    // /api/catalogo, fallback código): nome/preço/opções de hoje,
    // item pausado/fora do cardápio sai. Só grava se mudou.
    const guardados = ler();
    if (guardados.length) {
      void revalidarItens(guardados).then((rev) => {
        if (rev.mudou || rev.removidos.length) gravar(rev.itens);
      }).catch(() => undefined);
    }
    const aoMudar = () => setItens(ler());
    window.addEventListener("cardapio:carrinho-mudou", aoMudar);
    window.addEventListener("storage", aoMudar);
    return () => {
      window.removeEventListener("cardapio:carrinho-mudou", aoMudar);
      window.removeEventListener("storage", aoMudar);
    };
  }, []);

  // Ouve o evento disparado pelo botão "Adicionar ao carrinho" da página do produto.
  useEffect(() => {
    const aoAdicionar = (e: Event) => {
      const d = (e as CustomEvent).detail as { slug: string; nome: string; preco: number | null; obs?: string; montagem?: string[]; quantidade?: number; foto?: string | null } | undefined;
      if (d && d.slug) adicionarItem(d);
    };
    window.addEventListener("cardapio:adicionar", aoAdicionar);
    return () => window.removeEventListener("cardapio:adicionar", aoAdicionar);
  }, []);

  const adicionar = useCallback((novo: { slug: string; nome: string; preco: number | null; obs?: string; montagem?: string[] }) => {
    adicionarItem(novo);
  }, []);

  const alterar = useCallback((id: string, qtd: number) => {
    tocarSom(qtd <= 0 ? "remover" : "quantidade");
    let atual = ler();
    if (qtd <= 0) atual = atual.filter((x) => x.id !== id);
    else atual = atual.map((x) => (x.id === id ? { ...x, quantidade: Math.min(99, Math.floor(qtd)) } : x));
    gravar(atual);
  }, []);

  const anotar = useCallback((id: string, obs: string) => {
    gravar(ler().map((x) => (x.id === id ? { ...x, obs } : x)));
  }, []);

  const remover = useCallback((id: string) => {
    tocarSom("remover");
    gravar(ler().filter((x) => x.id !== id));
  }, []);

  // Remover tira só a quantidade
  // escolhida; o restante fica no carrinho. Só sai de vez se a
  // quantidade a remover for igual (ou maior) que a do item.
  const removerQuantidade = useCallback((id: string, quantidadeRemover: number) => {
    const tirar = Math.floor(quantidadeRemover);
    if (!Number.isFinite(tirar) || tirar <= 0) return;
    gravar(ler().flatMap((x) => {
      if (x.id !== id) return [x];
      const restante = x.quantidade - tirar;
      return restante > 0 ? [{ ...x, quantidade: restante }] : [];
    }));
  }, []);

  const limpar = useCallback(() => gravar([]), []);

  const total = itens.reduce((s, i) => s + (i.preco ?? 0) * i.quantidade, 0);
  const temPendente = itens.some((i) => i.preco === null);
  const quantidade = itens.reduce((s, i) => s + i.quantidade, 0);

  return { itens, carregado, adicionar, alterar, anotar, remover, removerQuantidade, limpar, total, temPendente, quantidade };
}

export function Total() {
  const { total, temPendente, quantidade } = useCarrinho();
  if (quantidade === 0) return null;
  return (
    <p className="carrinho-total">
      Total estimado: <strong>{formatarPreco(total)}</strong>
      {temPendente ? <span className="carrinho-aviso"> — há itens com preço a confirmar</span> : null}
    </p>
  );
}

// Campo de quantidade sem perder o foco ao digitar: o texto digitado é
// estado local e o input nunca remonta (o key={quantidade} antigo
// remontava o campo a cada tecla e o foco sumia). Dá para apagar tudo
// e digitar outro número; ao sair do campo, volta o valor válido.
function CampoQuantidade({ item, aoAlterar }: { item: ItemCarrinho; aoAlterar: (id: string, qtd: number) => void }) {
  const [texto, setTexto] = useState(String(item.quantidade));
  const focado = useRef(false);
  useEffect(() => {
    if (!focado.current) setTexto(String(item.quantidade));
  }, [item.quantidade]);
  return (
    <div className="contador">
      <button type="button" aria-label={`Diminuir quantidade de ${item.nome}`}
        onClick={() => aoAlterar(item.id, item.quantidade - 1)}>−</button>
      <input id={`qtd-${item.id}`} className="campo-qtd" type="number" min={1} max={99} inputMode="numeric"
        aria-label={`Quantidade de ${item.nome}`}
        value={texto}
        onFocus={(e) => { focado.current = true; e.currentTarget.select(); }}
        onChange={(e) => {
          const digitado = e.target.value.replace(/\D/g, "");
          setTexto(digitado);
          const valor = Number(digitado);
          if (valor >= 1) aoAlterar(item.id, valor);
        }}
        onBlur={() => { focado.current = false; setTexto(String(item.quantidade)); }} />
      <button type="button" aria-label={`Aumentar quantidade de ${item.nome}`}
        onClick={() => aoAlterar(item.id, item.quantidade + 1)}>+</button>
    </div>
  );
}

// Largura do botão Remover revelado ao arrastar (px). O conteúdo do item
// desliza exatamente isso, então o botão aparece inteiro, sem corte.
const LARGURA_REMOVER_ARRASTO = 88;

export function PaginaCarrinho() {
  const { itens, carregado, alterar, anotar, remover, removerQuantidade, limpar, total, temPendente, quantidade } = useCarrinho();
  // Animação 11: arrastar item para o lado revela Remover atrás dele;
  // soltar no meio do caminho encaixa aberto ou volta fechado.
  const [arrasto, setArrasto] = useState<{ id: string; dx: number; arrastando: boolean } | null>(null);
  const inicioX = useRef(0);
  const moveuArrasto = useRef(false);
  // Remover com 2+ do mesmo item: abre o seletor "Remover quantos?"
  // (vale para o botão Remover e para o revelado ao arrastar).
  // Com quantidade 1, remove direto, sem seletor.
  const [removendo, setRemovendo] = useState<{ id: string; qtd: number } | null>(null);
  const [avisoRemocao, setAvisoRemocao] = useState("");
  // 33. Excluir com dobra: o item dobra e colapsa antes de sair.
  const [dobrandoId, setDobrandoId] = useState<string | null>(null);
  const dobrarERemover = (id: string, removerFn: () => void) => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { removerFn(); return; }
    setDobrandoId(id);
    window.setTimeout(() => { removerFn(); setDobrandoId(null); }, 380);
  };
  const confirmarRemocaoRef = useRef<HTMLButtonElement | null>(null);
  const botoesRemoverRef = useRef(new Map<string, HTMLButtonElement>());
  const removendoId = removendo?.id ?? null;

  // Ao abrir o seletor, o foco vai para o botão de confirmar.
  useEffect(() => {
    if (removendoId) confirmarRemocaoRef.current?.focus();
  }, [removendoId]);

  const focarBotaoRemover = (id: string) => {
    requestAnimationFrame(() => botoesRemoverRef.current.get(id)?.focus());
  };

  const cancelarRemocao = (id: string) => {
    setRemovendo(null);
    focarBotaoRemover(id);
  };

  const pedirRemocao = (i: ItemCarrinho) => {
    setArrasto(null);
    if (removendo?.id === i.id) {
      cancelarRemocao(i.id);
      return;
    }
    if (i.quantidade <= 1) {
      setRemovendo(null);
      dobrarERemover(i.id, () => remover(i.id));
      setAvisoRemocao(`${i.nome} removido do carrinho.`);
      return;
    }
    setRemovendo({ id: i.id, qtd: 1 });
  };

  const confirmarRemocao = (i: ItemCarrinho, qtd: number) => {
    const restante = i.quantidade - qtd;
    if (restante <= 0) dobrarERemover(i.id, () => removerQuantidade(i.id, qtd));
    else removerQuantidade(i.id, qtd);
    setRemovendo(null);
    setArrasto(null);
    setAvisoRemocao(restante > 0
      ? `${qtd === 1 ? "Removido 1" : `Removidos ${qtd}`} de ${i.nome}. Restam ${restante} no carrinho.`
      : `${i.nome} removido do carrinho.`);
    if (restante > 0) focarBotaoRemover(i.id);
  };

  if (!carregado) {
    return <p className="carregando" role="status">Carregando seu carrinho…</p>;
  }

  if (itens.length === 0) {
    return (
      <div className="estado" role="status">
        <h2 className="estado-titulo">Seu carrinho está vazio</h2>
        <p className="estado-texto">Adicione produtos do cardápio para montar seu pedido.</p>
        <Link href="/" className="botao botao-principal">Ver o cardápio</Link>
      </div>
    );
  }

  return (
    <>
      <p className="sr-apenas" aria-live="polite">{avisoRemocao}</p>
      <ul className="lista-carrinho">
        {itens.map((i) => {
          const seletorAberto = removendo?.id === i.id;
          const qtdRemover = seletorAberto ? Math.min(removendo.qtd, i.quantidade) : 1;
          const restanteAposRemover = i.quantidade - qtdRemover;
          const dxArrasto = arrasto?.id === i.id ? arrasto.dx : 0;
          const arrastoAberto = dxArrasto <= -LARGURA_REMOVER_ARRASTO + 1;
          return (
          <li key={i.id} className={`item-arrasto${dobrandoId === i.id ? " dobrando" : ""}`}>
            {/* Botão atrás do item, dentro da largura do card: ao arrastar
                o conteúdo desliza e o botão aparece inteiro, sem corte.
                Vale o mesmo Remover por quantidade do botão normal. */}
            <button type="button" className="item-remover-arrasto"
              tabIndex={arrastoAberto ? 0 : -1}
              aria-hidden={!arrastoAberto}
              aria-label={i.quantidade > 1 ? `Remover ${i.nome}: escolher quantos remover` : `Remover ${i.nome}`}
              onClick={() => pedirRemocao(i)}>Remover</button>
            <div className={`item-carrinho item-arrastavel${arrasto?.id === i.id && arrasto.arrastando ? " arrastando" : ""}`}
              style={{ transform: dxArrasto ? `translateX(${dxArrasto}px)` : undefined }}
              onPointerDown={(e) => {
                if (e.pointerType === "mouse" && e.button !== 0) return;
                // Arrastar não começa em campo, botão ou link: ali o
                // toque é para digitar/clicar, sem brigar com o gesto.
                if ((e.target as HTMLElement).closest("input, textarea, button, a, select, label")) return;
                inicioX.current = e.clientX - dxArrasto;
                moveuArrasto.current = false;
                e.currentTarget.setPointerCapture(e.pointerId);
                setArrasto({ id: i.id, dx: dxArrasto, arrastando: true });
              }}
              onPointerMove={(e) => {
                if (arrasto?.id !== i.id || !arrasto.arrastando) return;
                // 32. Arrastar com peso: além do limite, o item resiste
                // (anda só 35% do dedo) e volta com encaixe elástico.
                const bruto = e.clientX - inicioX.current;
                const dx = bruto < -LARGURA_REMOVER_ARRASTO
                  ? -LARGURA_REMOVER_ARRASTO + (bruto + LARGURA_REMOVER_ARRASTO) * 0.35
                  : Math.min(0, bruto);
                if (Math.abs(dx - dxArrasto) > 2) moveuArrasto.current = true;
                // Sem transição durante o arrasto (classe .arrastando):
                // o item acompanha o dedo na hora, sem atraso.
                setArrasto({ id: i.id, dx, arrastando: true });
              }}
              onPointerUp={() => {
                if (arrasto?.id !== i.id) return;
                // Encaixa aberto se passou da metade; senão volta fechado.
                setArrasto(dxArrasto <= -LARGURA_REMOVER_ARRASTO / 2
                  ? { id: i.id, dx: -LARGURA_REMOVER_ARRASTO, arrastando: false }
                  : null);
              }}
              onPointerCancel={() => { if (arrasto?.id === i.id) setArrasto(null); }}
              onClickCapture={(e) => {
                // Toque no item aberto (sem arrastar) fecha o Remover.
                if (arrastoAberto && !moveuArrasto.current) {
                  e.preventDefault();
                  e.stopPropagation();
                  setArrasto(null);
                }
                moveuArrasto.current = false;
              }}>
            {(i.foto ?? fotoDe(i.slug)) ? (
              <Link href={`/produto/${i.slug}`} className="item-foto" aria-hidden="true" tabIndex={-1}>
                <FotoProduto src={(i.foto ?? fotoDe(i.slug))!} alt="" largura={76} altura={76} sizes="(max-width: 480px) 60px, 76px" />
              </Link>
            ) : null}
            <div className="item-dados">
              <Link href={`/produto/${i.slug}`} className="item-nome">{i.nome}</Link>
              {i.montagem && i.montagem.length > 0 ? (
                <span className="item-preco">{i.montagem.join(" · ")}</span>
              ) : null}
              <span className="item-preco">
                {formatarPreco(i.preco)}
                {i.preco !== null ? ` × ${i.quantidade} = ${formatarPreco(i.preco * i.quantidade)}` : ""}
              </span>
            </div>
            <div className="item-obs">
              <label className="rotulo" htmlFor={`obs-${i.id}`}>Observação deste item (opcional)</label>
              <textarea id={`obs-${i.id}`} className="campo" rows={2} maxLength={LIMITE_OBS_ITEM}
                value={i.obs} placeholder={exemploObservacao(i.slug)}
                onChange={(e) => anotar(i.id, e.target.value)} />
              <p className="ajuda contador-obs">{i.obs.length} / {LIMITE_OBS_ITEM}</p>
            </div>
            <div className="item-controles">
              <label className="rotulo-visual" htmlFor={`qtd-${i.id}`}>Quantidade</label>
              <CampoQuantidade item={i} aoAlterar={alterar} />
              <button type="button" className="botao botao-remover"
                ref={(el) => { if (el) botoesRemoverRef.current.set(i.id, el); else botoesRemoverRef.current.delete(i.id); }}
                aria-label={i.quantidade > 1 ? `Remover ${i.nome}: escolher quantos remover` : `Remover ${i.nome}`}
                aria-expanded={i.quantidade > 1 ? seletorAberto : undefined}
                aria-controls={i.quantidade > 1 ? `remover-qtd-${i.id}` : undefined}
                onClick={() => pedirRemocao(i)}>
                Remover
              </button>
            </div>
            {seletorAberto ? (
              <div className="remover-qtd" id={`remover-qtd-${i.id}`} role="group"
                aria-labelledby={`remover-qtd-titulo-${i.id}`}
                onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); cancelarRemocao(i.id); } }}>
                <p className="remover-qtd-titulo" id={`remover-qtd-titulo-${i.id}`}>Remover quantos?</p>
                <p className="remover-qtd-ajuda" aria-live="polite">
                  {restanteAposRemover > 0
                    ? `Você tem ${i.quantidade} no carrinho. Ficam ${restanteAposRemover}.`
                    : `Você tem ${i.quantidade} no carrinho. O item sai do carrinho.`}
                </p>
                <div className="remover-qtd-linha">
                  <div className="contador remover-qtd-contador" role="group"
                    aria-label={`Quantidade a remover de ${i.nome}`}>
                    <button type="button" aria-label="Remover um a menos" disabled={qtdRemover <= 1}
                      onClick={() => setRemovendo({ id: i.id, qtd: Math.max(1, qtdRemover - 1) })}>−</button>
                    <output className="remover-qtd-valor" aria-label={`${qtdRemover} a remover`}>{qtdRemover}</output>
                    <button type="button" aria-label="Remover um a mais" disabled={qtdRemover >= i.quantidade}
                      onClick={() => setRemovendo({ id: i.id, qtd: Math.min(i.quantidade, qtdRemover + 1) })}>+</button>
                  </div>
                  <button type="button" className="botao remover-qtd-confirmar" ref={confirmarRemocaoRef}
                    onClick={() => confirmarRemocao(i, qtdRemover)}>
                    Remover {qtdRemover}
                  </button>
                  <button type="button" className="botao botao-secundario remover-qtd-cancelar"
                    onClick={() => cancelarRemocao(i.id)}>
                    Cancelar
                  </button>
                </div>
              </div>
            ) : null}
            </div>
          </li>
          );
        })}
      </ul>

      {/* Animação 8 removida: sem barra nem texto "Entrega liberada" no
          carrinho. A regra do pedido mínimo para entrega (config)
          continua valendo no checkout/servidor. */}
      <Total />

      {temPendente ? (
        <p className="alerta" role="note">
          Um ou mais itens ainda têm preço a confirmar. O total mostrado não inclui esses itens e o valor
          final será informado pelo estabelecimento.
        </p>
      ) : null}

      <div className="acoes-carrinho">
        <Link href="/checkout" prefetch className="botao botao-principal botao-finalizar-brilho">Finalizar pedido</Link>
        <button type="button" className="botao botao-secundario" onClick={async () => { if (await confirmar("Esvaziar carrinho?", "Esvaziar", true)) limpar(); }}>
          Esvaziar carrinho
        </button>
      </div>
      <p className="contagem">{quantidade} {quantidade === 1 ? "item" : "itens"} no carrinho</p>

      <p className="nota-finalizacao">
        A finalização abre uma conversa no WhatsApp com o resumo do pedido. <strong>A abertura da conversa
        não significa que o pedido foi recebido</strong> — a confirmação depende do estabelecimento.
      </p>
    </>
  );
}
