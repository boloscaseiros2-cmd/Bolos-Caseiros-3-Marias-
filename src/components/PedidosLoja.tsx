"use client";
import { useCallback, useEffect, useState } from "react";
import { ConviteAcessoLoja, useAcessoLoja } from "@/components/AcessoLoja";
import { confirmar } from "@/components/Confirmar";
import { formatarPreco } from "@/data/catalogo";
import {
  ROTULO_STATUS_LOJA, STATUS_PEDIDO,
  type PedidoLoja,
} from "@/lib/loja-admin-validacao";
import type { StatusPedido } from "@/lib/pedidos";

// Pedidos da loja dentro da própria loja (fase C), no design dela e
// mobile primeiro — sem painel. Só a dona logada como admin vê a
// lista; visitante e cliente comum veem só o convite para entrar
// (e a API recusa qualquer chamada deles sem devolver dado). Mudar
// status pede confirmação no design da página. O comprovante do
// Pix é privado: aqui aparece só "comprovante enviado", sem link.

const ROTULO_MODO: Record<string, string> = {
  entrega: "Entrega (Uber, frete no WhatsApp)",
  "novo-endereco": "Entrega (Uber, frete no WhatsApp)",
  balcao: "Retirada no balcão",
  retirada: "Retirada no balcão",
};

function dataHora(iso: string): string {
  const d = new Date(iso);
  if (!iso || Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

function rotuloStatus(status: string): string {
  return ROTULO_STATUS_LOJA[status as StatusPedido] ?? status;
}

export function PedidosLoja() {
  const acesso = useAcessoLoja();
  const [pedidos, setPedidos] = useState<PedidoLoja[]>([]);
  const [liberado, setLiberado] = useState<boolean | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [filtro, setFiltro] = useState<string>("todos");
  const [rascunho, setRascunho] = useState<Record<string, string>>({});
  const [salvandoId, setSalvandoId] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro("");
    try {
      const r = await fetch("/api/admin/pedidos", { cache: "no-store" });
      const d = await r.json().catch(() => null);
      if (!r.ok || !d?.ok) {
        setErro(d?.erro ?? "Não foi possível carregar os pedidos agora. Tente de novo.");
        return;
      }
      setLiberado(d.liberado === true);
      setPedidos(Array.isArray(d.pedidos) ? d.pedidos : []);
    } catch {
      setErro("Sem conexão. Confira sua internet e tente novamente.");
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    if (acesso === "admin") void carregar();
  }, [acesso, carregar]);

  async function salvarStatus(pedido: PedidoLoja) {
    const novo = rascunho[pedido.id];
    if (!novo || novo === pedido.status) return;
    const rotulo = pedido.codigo ?? "deste pedido";
    const confirmou = await confirmar(
      `Mudar o pedido ${rotulo} de "${rotuloStatus(pedido.status)}" para "${rotuloStatus(novo)}"?`,
      "Mudar status"
    );
    if (!confirmou) return;
    setSalvandoId(pedido.id);
    setErro("");
    setAviso("");
    try {
      const r = await fetch("/api/admin/pedidos", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: pedido.id, status: novo }),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok || !d?.ok || !d.pedido) {
        setErro(d?.erro ?? "Não foi possível mudar o status agora. Tente novamente.");
        return;
      }
      setPedidos((atual) =>
        atual.map((p) => (p.id === pedido.id ? d.pedido : p))
      );
      setRascunho((atual) => {
        const copia = { ...atual };
        delete copia[pedido.id];
        return copia;
      });
      setAviso(`Pedido ${rotulo} agora está "${rotuloStatus(novo)}".`);
    } catch {
      setErro("Sem conexão. Confira sua internet e tente novamente.");
    } finally {
      setSalvandoId(null);
    }
  }

  if (acesso === "carregando") {
    return (
      <section className="secao">
        <h1 className="titulo-pagina">Pedidos da loja</h1>
        <p className="loja-admin-ajuda">Carregando…</p>
      </section>
    );
  }
  if (acesso !== "admin") return <ConviteAcessoLoja titulo="Pedidos da loja" />;

  const visiveis = filtro === "todos"
    ? pedidos
    : pedidos.filter((p) => p.status === filtro);
  const aguardando = pedidos.filter((p) => p.status === "em_analise").length;

  // Resuminho do dia (dado real da lista): pedidos de hoje no fuso da
  // loja e total vendido hoje, sem contar cancelado/negado/reembolsado.
  const hojeSP = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  const pedidosHoje = pedidos.filter((p) =>
    p.criadoEm && new Date(p.criadoEm).toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }) === hojeSP
  );
  const vendidoHoje = pedidosHoje
    .filter((p) => !["cancelado", "negado", "reembolsado"].includes(p.status))
    .reduce((soma, p) => soma + (Number(p.total) || 0), 0);

  return (
    <section className="secao">
      <h1 className="titulo-pagina">Pedidos da loja</h1>
      <p className="loja-admin-ajuda">
        Os pedidos mais recentes, do mais novo para o mais antigo.
        {aguardando > 0
          ? ` ${aguardando} ${aguardando === 1 ? "pedido aguardando" : "pedidos aguardando"} sua confirmação.`
          : ""}
      </p>

      {/* 48. Resuminho do dia com pop suave ao aparecer. */}
      <div className="resumo-dia" role="status" aria-label="Resumo de hoje">
        <div className="resumo-dia-item">
          <strong>{pedidosHoje.length}</strong>
          <span>{pedidosHoje.length === 1 ? "pedido hoje" : "pedidos hoje"}</span>
        </div>
        <div className="resumo-dia-item">
          <strong>{formatarPreco(vendidoHoje)}</strong>
          <span>vendido hoje</span>
        </div>
        <div className="resumo-dia-item">
          <strong>{aguardando}</strong>
          <span>aguardando confirmação</span>
        </div>
      </div>

      {liberado === false && (
        <p className="editar-loja-aviso" role="status">
          A edição ainda não está liberada nesta loja. Assim que
          liberar, os pedidos aparecem aqui e dá para mudar o status
          por esta tela.
        </p>
      )}
      {erro && <p className="editar-loja-erro" role="alert">{erro}</p>}
      {aviso && <p className="editar-loja-salvo" role="status">{aviso}</p>}

      <div className="loja-admin-barra">
        <label className="loja-admin-filtro">
          <span>Mostrar</span>
          <select
            className="editar-produto-select"
            value={filtro}
            onChange={(e) => setFiltro(e.target.value)}
          >
            <option value="todos">Todos os pedidos</option>
            {STATUS_PEDIDO.map((s) => (
              <option key={s} value={s}>{ROTULO_STATUS_LOJA[s]}</option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="botao botao-secundario"
          onClick={() => void carregar()}
          disabled={carregando}
        >
          {carregando ? "Atualizando…" : "Atualizar"}
        </button>
      </div>

      {carregando && pedidos.length === 0 ? (
        <p className="loja-admin-ajuda">Carregando os pedidos…</p>
      ) : visiveis.length === 0 ? (
        <p className="loja-admin-ajuda">
          {liberado === false
            ? "Nenhum pedido para mostrar por enquanto."
            : filtro === "todos"
              ? "Nenhum pedido ainda. Quando um cliente finalizar pelo site, ele aparece aqui."
              : `Nenhum pedido "${rotuloStatus(filtro)}" por enquanto.`}
        </p>
      ) : (
        <div className="loja-admin-lista">
          {visiveis.map((p) => {
            const escolhido = rascunho[p.id] ?? p.status;
            const mudou = escolhido !== p.status;
            return (
              <article key={p.id} className="loja-admin-cartao">
                <header className="loja-admin-cartao-topo">
                  <strong>{p.codigo ?? "Pedido"}</strong>
                  <span className={`loja-admin-selo selo-${p.status}`}>
                    {rotuloStatus(p.status)}
                  </span>
                </header>
                <p className="loja-admin-meta">
                  {dataHora(p.criadoEm)}
                  {p.nome ? ` · ${p.nome}` : ""}
                  {p.telefone ? (
                    <>
                      {" · "}
                      <a href={`tel:+55${p.telefone.replace(/\D/g, "")}`}>
                        {p.telefone}
                      </a>
                    </>
                  ) : null}
                </p>
                <p className="loja-admin-meta">
                  {p.modoEntrega
                    ? ROTULO_MODO[p.modoEntrega] ?? p.modoEntrega
                    : "Modo de entrega não informado"}
                  {p.formaPagamento ? ` · Pagamento: ${p.formaPagamento}` : ""}
                  {p.comprovanteEnviado ? " · Comprovante enviado" : ""}
                </p>
                {p.endereco && (
                  <p className="loja-admin-meta">Endereço: {p.endereco}</p>
                )}
                {p.itens.length > 0 && (
                  <ul className="loja-admin-itens">
                    {p.itens.map((item, i) => (
                      <li key={i}>
                        <span>
                          {item.quantidade}× {item.nome}
                          {item.montagem.length > 0
                            ? <small>{item.montagem.join(", ")}</small>
                            : null}
                          {item.obs ? <small>Obs.: {item.obs}</small> : null}
                        </span>
                        {item.preco !== null && (
                          <span>{formatarPreco(item.preco * item.quantidade)}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                <dl className="loja-admin-valores">
                  <div><dt>Subtotal</dt><dd>{formatarPreco(p.subtotal)}</dd></div>
                  {p.desconto > 0 && (
                    <div>
                      <dt>{p.cupomCodigo ? `Cupom ${p.cupomCodigo}` : "Desconto"}</dt>
                      <dd>−{formatarPreco(p.desconto)}</dd>
                    </div>
                  )}
                  {p.taxaEntrega > 0 && (
                    <div><dt>Taxa de entrega</dt><dd>{formatarPreco(p.taxaEntrega)}</dd></div>
                  )}
                  <div className="loja-admin-total">
                    <dt>Total</dt><dd>{formatarPreco(p.total)}</dd>
                  </div>
                </dl>
                {p.observacoes && (
                  <p className="loja-admin-meta">Observações: {p.observacoes}</p>
                )}
                <div className="loja-admin-status">
                  <label>
                    <span>Status do pedido</span>
                    <select
                      className="editar-produto-select"
                      value={escolhido}
                      disabled={salvandoId === p.id || liberado === false}
                      onChange={(e) =>
                        setRascunho((atual) => ({ ...atual, [p.id]: e.target.value }))
                      }
                    >
                      {STATUS_PEDIDO.map((s) => (
                        <option key={s} value={s}>{ROTULO_STATUS_LOJA[s]}</option>
                      ))}
                      {!STATUS_PEDIDO.includes(p.status as StatusPedido) && (
                        <option value={p.status}>{rotuloStatus(p.status)}</option>
                      )}
                    </select>
                  </label>
                  {mudou && (
                    <button
                      type="button"
                      className="botao botao-principal"
                      disabled={salvandoId === p.id}
                      onClick={() => void salvarStatus(p)}
                    >
                      {salvandoId === p.id ? "Salvando…" : "Salvar status"}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
