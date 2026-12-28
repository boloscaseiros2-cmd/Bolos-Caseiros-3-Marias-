"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { User } from "@supabase/supabase-js";
import { criarClienteNavegador } from "@/lib/supabase/client";
import { formatarMoeda, BAIRROS, CIDADE_PADRAO } from "@/lib/entrega";
import {
  listarEnderecosSalvos, adicionarEndereco, editarEndereco, removerEndereco,
  type EnderecoSalvo,
} from "@/lib/enderecos";
import { STATUS_CLIENTE, type Pedido } from "@/lib/pedidos";
import { repetirPedido, ultimoPedidoDoAparelho } from "@/lib/repetir";

export default function Conta() {
  const router = useRouter();
  const [carregando, setCarregando] = useState(true);
  const [email, setEmail] = useState<string | null>(null);
  const [perfil, setPerfil] = useState<{ nome?: string; telefone?: string }>({});
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [usuarioId, setUsuarioId] = useState<string | null>(null);
  const [enderecos, setEnderecos] = useState<EnderecoSalvo[]>([]);
  const [novo, setNovo] = useState({ rua: "", numero: "", complemento: "", bairro: BAIRROS[0] ?? "", cidade: CIDADE_PADRAO, referencia: "" });
  const [enderecoErro, setEnderecoErro] = useState("");
  const [enderecoOk, setEnderecoOk] = useState("");
  const [salvandoEndereco, setSalvandoEndereco] = useState(false);
  // Endereço salvo em edição (null = cadastrando um novo).
  const [editando, setEditando] = useState<{ id: string; rotulo: string; texto: string } | null>(null);
  const [repetindo, setRepetindo] = useState(false);
  const [repetirAviso, setRepetirAviso] = useState("");
  const [ultimoAparelho, setUltimoAparelho] = useState<ReturnType<typeof ultimoPedidoDoAparelho>>([]);
  const statusRef = useRef<Map<string, string>>(new Map());
  const [statusAviso, setStatusAviso] = useState("");

  useEffect(() => {
    const sb = criarClienteNavegador();
    if (!sb) {
      setCarregando(false);
      return;
    }
    sb.auth
      .getUser()
      .then(({ data }: { data: { user: User | null } }) => {
        setEmail(data.user?.email ?? null);
        setPerfil(data.user?.user_metadata ?? {});
        if (data.user) {
          setUsuarioId(data.user.id);
          listarEnderecosSalvos(sb, data.user.id)
            .then(setEnderecos, () => setEnderecos([]));
          sb.from("pedidos")
            .select("id,codigo,nome,telefone,endereco,observacoes,modo_entrega,forma_pagamento,pagamento_detalhe,cupom_codigo,desconto,subtotal,taxa_entrega,total,status,itens,comprovante_path,criado_em")
            .eq("usuario_id", data.user.id)
            .order("criado_em", { ascending: false })
            .limit(50)
            .then(({ data: lista }) => setPedidos((lista as Pedido[]) ?? []),
                  () => setPedidos([]));
        }
      })
      .catch(() => setEmail(null))
      .finally(() => setCarregando(false));
  }, []);

  // Status em tempo real sem recarregar: consulta leve a cada 15s,
  // pausada com a aba oculta. Mudou o status, avisa na tela.
  useEffect(() => {
    if (!usuarioId) return;
    let ativo = true;
    const consultar = async () => {
      if (document.visibilityState !== "visible") return;
      const sb = criarClienteNavegador();
      if (!sb) return;
      const { data: lista } = await sb.from("pedidos")
        .select("id,codigo,nome,telefone,endereco,observacoes,modo_entrega,forma_pagamento,pagamento_detalhe,cupom_codigo,desconto,subtotal,taxa_entrega,total,status,itens,comprovante_path,criado_em")
        .eq("usuario_id", usuarioId)
        .order("criado_em", { ascending: false }).limit(50);
      if (!ativo || !Array.isArray(lista)) return;
      for (const p of lista as Pedido[]) {
        const antes = statusRef.current.get(p.id);
        if (antes && antes !== p.status) {
          setStatusAviso(`Seu pedido mudou: ${STATUS_CLIENTE[p.status] ?? p.status}.`);
        }
        statusRef.current.set(p.id, p.status);
      }
      setPedidos(lista as Pedido[]);
    };
    const id = setInterval(consultar, 15000);
    document.addEventListener("visibilitychange", consultar);
    return () => { ativo = false; clearInterval(id); document.removeEventListener("visibilitychange", consultar); };
  }, [usuarioId]);

  useEffect(() => { setUltimoAparelho(ultimoPedidoDoAparelho()); }, []);
  // Aviso de endereço (erro ou salvo) sempre à vista: rola até a mensagem
  // para nunca parecer que o botão não fez nada.
  useEffect(() => {
    if (enderecoErro || enderecoOk) {
      document.getElementById("endereco-mensagem")
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [enderecoErro, enderecoOk]);
  // Semeia os status conhecidos para o aviso só disparar em mudança nova.
  useEffect(() => {
    for (const p of pedidos) if (!statusRef.current.has(p.id)) statusRef.current.set(p.id, p.status);
  }, [pedidos]);

  async function repetir(itens: Parameters<typeof repetirPedido>[0]) {
    setRepetindo(true); setRepetirAviso("");
    const r = await repetirPedido(itens).catch(() => ({ ok: false, faltaram: [] as string[] }));
    setRepetindo(false);
    if (!r.ok) {
      setRepetirAviso("Os itens do último pedido não estão mais no cardápio. Veja o cardápio para montar um novo.");
      return;
    }
    if (r.faltaram.length > 0) {
      setRepetirAviso(`Carrinho remontado com os preços de hoje. Não estão mais no cardápio: ${r.faltaram.join(", ")}.`);
    }
    router.push("/carrinho");
  }

  if (carregando) return <p className="carregando" role="status">Carregando…</p>;

  if (!email) {
    return (
      <div className="estado" role="status">
        <h2 className="estado-titulo">Seus pedidos ficam aqui</h2>
        <p className="estado-texto">
          Entre na sua conta para acompanhar cada pedido de pertinho e, depois
          que ele for finalizado, deixar sua avaliação. Ainda não tem conta?
          Criar é rapidinho — e o cardápio continua aberto para você, com ou
          sem cadastro.
        </p>
        {ultimoAparelho.length > 0 ? (
          <div className="acoes-carrinho">
            <button type="button" className="botao botao-principal" disabled={repetindo}
              onClick={() => repetir(ultimoAparelho)}>
              {repetindo ? "Montando…" : "Repetir último pedido"}
            </button>
          </div>
        ) : null}
        {repetirAviso ? <p className="alerta" role="alert">{repetirAviso}</p> : null}
        <div className="acoes-carrinho">
          <Link href="/login" className="botao botao-principal">Entrar</Link>
          <Link href="/cadastro" className="botao botao-secundario">Criar cadastro</Link>
        </div>
      </div>
    );
  }

  return (
    <>
      <h1 className="titulo-pagina">Meus pedidos</h1>
      <div className="form">
        {perfil.nome ? <strong>Olá, {perfil.nome}</strong> : null}
        {perfil.telefone ? <span>📱 {perfil.telefone}</span> : null}
        <span>✉️ {email}</span>
        <button
          type="button"
          className="botao botao-secundario"
          onClick={async () => {
            await criarClienteNavegador()?.auth.signOut();
            setEmail(null);
          }}
        >
          Sair da conta
        </button>
      </div>

      <section className="bloco" aria-labelledby="meus-enderecos">
        <h2 id="meus-enderecos" className="bloco-titulo">Meus endereços</h2>
        <p className="ajuda">
          Endereços guardados na sua conta: no próximo pedido eles aparecem
          para você só escolher. Só você vê os seus endereços.
        </p>
        {enderecos.length === 0 ? (
          <p className="ajuda">Você ainda não tem endereço salvo. Cadastre um abaixo.</p>
        ) : (
          <ul className="resumo">
            {enderecos.map((e) => (
              <li key={e.id}>
                {e.texto}
                {e.origem === "pedido" ? (
                  <span className="resumo-obs">Usado em pedido anterior</span>
                ) : null}
                {e.origem === "salvo" ? (
                  <span className="resumo-obs">
                    <button type="button" className="botao botao-secundario"
                      onClick={() => {
                        setEnderecoErro(""); setEnderecoOk("");
                        setEditando({ id: e.id, rotulo: e.rotulo, texto: e.texto });
                        setNovo({
                          rua: e.rua, numero: e.numero, complemento: e.complemento,
                          bairro: e.bairro || BAIRROS[0] || "", cidade: e.cidade || CIDADE_PADRAO,
                          referencia: e.referencia,
                        });
                        document.getElementById("end-cidade")?.scrollIntoView({ behavior: "smooth", block: "center" });
                      }}>
                      Editar
                    </button>{" "}
                    <button type="button" className="botao botao-remover"
                      onClick={async () => {
                        const sb = criarClienteNavegador();
                        if (!sb || !usuarioId) return;
                        if (await removerEndereco(sb, usuarioId, e.id)) {
                          setEnderecos((lista) => lista.filter((x) => x.id !== e.id));
                          if (editando?.id === e.id) setEditando(null);
                          setEnderecoOk("Endereço removido.");
                        } else {
                          setEnderecoErro("Não foi possível remover agora. Tente de novo em instantes.");
                        }
                      }}>
                      Remover
                    </button>
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        )}
        {editando ? (
          <p className="ajuda" role="status">
            Editando o endereço: <strong>{editando.texto}</strong>. Altere os
            campos abaixo e toque em Salvar alterações.
          </p>
        ) : null}
        <div className="endereco-campos">
          <div className="campo-grupo">
            <label className="rotulo" htmlFor="end-cidade">Cidade</label>
            <input id="end-cidade" className="campo" value={novo.cidade}
              onChange={(e) => setNovo({ ...novo, cidade: e.target.value })} />
          </div>
          <div className="campo-grupo">
            <label className="rotulo" htmlFor="end-rua">Rua / Logradouro / Avenida *</label>
            <input id="end-rua" className="campo" value={novo.rua} maxLength={500}
              onChange={(e) => setNovo({ ...novo, rua: e.target.value })} />
          </div>
          <div className="campo-grupo">
            <label className="rotulo" htmlFor="end-numero">Número da Residência *</label>
            <input id="end-numero" className="campo" value={novo.numero} maxLength={20}
              onChange={(e) => setNovo({ ...novo, numero: e.target.value })} />
          </div>
          <div className="campo-grupo">
            <label className="rotulo" htmlFor="end-complemento">Complemento</label>
            <input id="end-complemento" className="campo" value={novo.complemento}
              onChange={(e) => setNovo({ ...novo, complemento: e.target.value })} />
          </div>
          <div className="campo-grupo">
            <label className="rotulo" htmlFor="end-bairro">Bairro</label>
            {BAIRROS.length > 0 ? (
              <select id="end-bairro" className="campo" value={novo.bairro}
                onChange={(e) => setNovo({ ...novo, bairro: e.target.value })}>
                {novo.bairro && !BAIRROS.includes(novo.bairro) ? (
                  <option value={novo.bairro}>{novo.bairro}</option>
                ) : null}
                {BAIRROS.map((b) => <option key={b} value={b}>{b}</option>)}
              </select>
            ) : (
              <input id="end-bairro" className="campo" value={novo.bairro} maxLength={120}
                onChange={(e) => setNovo({ ...novo, bairro: e.target.value })} placeholder="Seu bairro" />
            )}
          </div>
          <div className="campo-grupo">
            <label className="rotulo" htmlFor="end-referencia">Ponto de Referência</label>
            <input id="end-referencia" className="campo" value={novo.referencia} maxLength={250}
              onChange={(e) => setNovo({ ...novo, referencia: e.target.value })} />
          </div>
          {enderecoErro ? <p id="endereco-mensagem" className="alerta" role="alert">{enderecoErro}</p> : null}
          {enderecoOk ? <p id="endereco-mensagem" className="alerta alerta-info" role="status">{enderecoOk}</p> : null}
          <button type="button" className="botao botao-principal" disabled={salvandoEndereco}
            onClick={async () => {
              setEnderecoErro(""); setEnderecoOk("");
              if (novo.rua.trim().length < 3) { setEnderecoErro("Informe a rua/logradouro para salvar o endereço."); return; }
              if (novo.numero.trim().length < 1) { setEnderecoErro("Informe o número da residência para salvar o endereço."); return; }
              const sb = criarClienteNavegador();
              if (!sb || !usuarioId) { setEnderecoErro("Entre na sua conta para salvar endereços."); return; }
              setSalvandoEndereco(true);
              try {
                const r = editando
                  ? await editarEndereco(sb, usuarioId, editando.id, { rotulo: editando.rotulo, ...novo })
                  : await adicionarEndereco(sb, usuarioId, { rotulo: "", ...novo });
                if (!r.ok) { setEnderecoErro(r.erro ?? "Não foi possível salvar agora. Tente de novo em instantes."); return; }
                const lista = await listarEnderecosSalvos(sb, usuarioId).catch(() => null);
                if (lista) setEnderecos(lista);
                setNovo({ rua: "", numero: "", complemento: "", bairro: BAIRROS[0] ?? "", cidade: CIDADE_PADRAO, referencia: "" });
                setEnderecoOk(editando ? "Endereço atualizado." : "Endereço salvo na sua conta.");
                setEditando(null);
              } catch {
                setEnderecoErro("Não foi possível salvar o endereço agora. Confira sua internet e tente de novo.");
              } finally {
                setSalvandoEndereco(false);
              }
            }}>
            {salvandoEndereco ? "Salvando…" : editando ? "Salvar alterações" : "Salvar novo endereço"}
          </button>
          {editando ? (
            <button type="button" className="botao botao-remover" disabled={salvandoEndereco}
              onClick={() => {
                setEditando(null); setEnderecoErro("");
                setNovo({ rua: "", numero: "", complemento: "", bairro: BAIRROS[0] ?? "", cidade: CIDADE_PADRAO, referencia: "" });
              }}>
              Cancelar edição
            </button>
          ) : null}
        </div>
      </section>
      {pedidos.length === 0 ? (
        <div className="estado" role="status">
          <h2 className="estado-titulo">Nenhum pedido registrado ainda</h2>
          <p className="estado-texto">
            Quando você fizer um pedido pelo site estando na sua conta, ele
            aparece aqui com o andamento.
          </p>
          <Link href="/" className="botao botao-principal">Ver o cardápio</Link>
        </div>
      ) : (
        <section className="bloco">
          <h2 className="bloco-titulo">Seus pedidos</h2>
          <p className="ajuda" role="status">
            O status atualiza sozinho aqui, sem recarregar a página.
            {statusAviso ? <> <strong>{statusAviso}</strong></> : null}
          </p>
          {repetirAviso ? <p className="alerta" role="alert">{repetirAviso}</p> : null}
          <div className="acoes-carrinho">
            <button type="button" className="botao botao-principal" disabled={repetindo}
              onClick={() => repetir((pedidos[0]?.itens ?? []) as Parameters<typeof repetirPedido>[0])}>
              {repetindo ? "Montando…" : "Repetir último pedido"}
            </button>
          </div>
          <ul className="resumo">
            {pedidos.map((p) => (
              <li key={p.id}>
                <strong>{STATUS_CLIENTE[p.status] ?? p.status}</strong>
                {p.codigo ? <> · {p.codigo}</> : null} ·{" "}
                {new Date(p.criado_em).toLocaleString("pt-BR", {
                  day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit",
                })}{" "}
                · <strong>{formatarMoeda(Number(p.total) || 0)}</strong>
                <span className="resumo-obs">
                  {(Array.isArray(p.itens) ? p.itens : [])
                    .map((i) => `${i.quantidade}× ${i.nome}`).join(" · ")}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
