"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { criarClienteNavegador } from "@/lib/supabase/client";
import { loja } from "@/config/loja";

// Leitura pública nunca traz usuario_id; a própria avaliação vem de uma
// consulta separada, filtrada pela conta logada.
type Avaliacao = {
  id: string;
  nome: string;
  nota: number;
  comentario: string;
  created_at: string;
};

function Estrelas({ nota, tamanho = "1.05rem" }: { nota: number; tamanho?: string }) {
  return (
    <span className="estrelas" style={{ fontSize: tamanho }} aria-label={`${nota} de 5 estrelas`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className={n <= nota ? "estrela cheia" : "estrela"} aria-hidden="true">★</span>
      ))}
    </span>
  );
}

export default function Avaliacoes() {
  const [lista, setLista] = useState<Avaliacao[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [usuario, setUsuario] = useState<{ id: string; nome: string } | null>(null);
  const [minha, setMinha] = useState<Avaliacao | null>(null);
  const [podeAvaliar, setPodeAvaliar] = useState(false);
  const [nota, setNota] = useState(0);
  const [comentario, setComentario] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState("");
  const [erro, setErro] = useState("");

  const carregar = useCallback(async () => {
    const sb = criarClienteNavegador();
    if (!sb) { setCarregando(false); return; }
    const [{ data: avaliacoes }, { data: sessao }] = await Promise.all([
      sb.from("avaliacoes")
        .select("id,nome,nota,comentario,created_at")
        .order("created_at", { ascending: false }),
      sb.auth.getUser(),
    ]);
    setLista((avaliacoes ?? []) as Avaliacao[]);
    const u = sessao.user;
    if (u) {
      setUsuario({ id: u.id, nome: (u.user_metadata?.nome as string) || u.email?.split("@")[0] || "Cliente" });
      const [{ data: finalizados }, { data: propria }] = await Promise.all([
        sb.from("pedidos").select("id").eq("usuario_id", u.id).eq("status", "finalizado").limit(1),
        sb.from("avaliacoes")
          .select("id,nome,nota,comentario,created_at")
          .eq("usuario_id", u.id)
          .maybeSingle(),
      ]);
      setPodeAvaliar(Boolean(finalizados?.length));
      setMinha((propria as Avaliacao | null) ?? null);
      if (propria) { setNota(propria.nota); setComentario(propria.comentario); }
    }
    setCarregando(false);
  }, []);

  useEffect(() => { carregar(); }, [carregar]);

  const media = useMemo(
    () => (lista.length ? lista.reduce((s, a) => s + a.nota, 0) / lista.length : 0),
    [lista],
  );

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setErro(""); setAviso("");
    if (!usuario) return;
    if (nota < 1) { setErro("Escolha de 1 a 5 estrelas."); return; }
    const sb = criarClienteNavegador();
    if (!sb) return;
    setEnviando(true);
    const { error } = await sb.from("avaliacoes").upsert(
      { usuario_id: usuario.id, nome: usuario.nome, nota, comentario: comentario.trim().slice(0, 500) },
      { onConflict: "usuario_id" },
    );
    setEnviando(false);
    if (error) { setErro("Não foi possível salvar sua avaliação agora. Tente novamente."); return; }
    setAviso(minha ? "Avaliação atualizada. Obrigado!" : "Avaliação publicada. Obrigado!");
    carregar();
  }

  async function excluir() {
    if (!usuario || !minha) return;
    const sb = criarClienteNavegador();
    if (!sb) return;
    const { error } = await sb.from("avaliacoes").delete().eq("usuario_id", usuario.id);
    if (error) { setErro("Não foi possível excluir agora. Tente novamente."); return; }
    setMinha(null); setNota(0); setComentario("");
    setAviso("Avaliação excluída.");
    carregar();
  }

  return (
    <>
      <h1 className="titulo-pagina">Avaliações</h1>

      <section className="bloco avaliacao-resumo" aria-label="Resumo das avaliações">
        <strong className="avaliacao-media">{lista.length ? media.toFixed(1).replace(".", ",") : "—"}</strong>
        <Estrelas nota={Math.round(media)} tamanho="1.5rem" />
        <span>{lista.length} {lista.length === 1 ? "avaliação" : "avaliações"}</span>
      </section>

      {carregando ? (
        <p className="carregando" role="status">Carregando…</p>
      ) : usuario && podeAvaliar ? (
        <form className="bloco avaliacao-form" onSubmit={enviar}>
          <h2 className="bloco-titulo">{minha ? "Sua avaliação" : `Avalie ${loja.nome}`}</h2>
          <div className="avaliacao-nota" role="radiogroup" aria-label="Sua nota">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={nota === n}
                aria-label={`${n} ${n === 1 ? "estrela" : "estrelas"}`}
                className={n <= nota ? "estrela-botao cheia" : "estrela-botao"}
                onClick={() => setNota(n)}
              >★</button>
            ))}
          </div>
          <label className="rotulo" htmlFor="avaliacao-comentario">Seu comentário</label>
          <textarea
            id="avaliacao-comentario"
            className="campo"
            rows={3}
            maxLength={500}
            value={comentario}
            onChange={(e) => setComentario(e.target.value)}
            placeholder="Conte como foi seu pedido…"
          />
          <p className="ajuda">{comentario.length}/500</p>
          {erro ? <p className="erro" role="alert">{erro}</p> : null}
          {aviso ? <p className="alerta alerta-info" role="status">{aviso}</p> : null}
          <div className="acoes-carrinho">
            <button type="submit" className="botao botao-principal" disabled={enviando}>
              {enviando ? "Salvando…" : minha ? "Atualizar avaliação" : "Publicar avaliação"}
            </button>
            {minha ? (
              <button type="button" className="botao botao-limpar" onClick={excluir}>Excluir</button>
            ) : null}
          </div>
        </form>
      ) : usuario ? (
        <section className="bloco avaliacao-convite">
          <h2 className="bloco-titulo">Avaliação após o pedido</h2>
          <p>Sua avaliação é liberada depois que seu primeiro pedido for finalizado. Faça seu pedido e volte aqui para contar como foi!</p>
          <div className="acoes-carrinho">
            <Link href="/" className="botao botao-principal">Ver o cardápio</Link>
          </div>
        </section>
      ) : (
        <section className="bloco avaliacao-convite">
          <h2 className="bloco-titulo">Já pediu com a gente?</h2>
          <p>Entre com sua conta para deixar sua avaliação após o pedido finalizado.</p>
          <div className="acoes-carrinho">
            <Link href="/login" className="botao botao-principal">Entrar</Link>
            <Link href="/cadastro" className="botao botao-secundario">Criar conta</Link>
          </div>
        </section>
      )}

      {lista.length === 0 && !carregando ? (
        <p className="estado-texto">Ainda não há avaliações. Seja a primeira pessoa a avaliar!</p>
      ) : (
        <ul className="avaliacao-lista">
          {lista.map((a) => (
            <li key={a.id} className="bloco avaliacao-item">
              <div className="avaliacao-cabecalho">
                <strong>{a.nome || "Cliente"}</strong>
                <Estrelas nota={a.nota} />
              </div>
              {a.comentario ? <p>{a.comentario}</p> : null}
              <time dateTime={a.created_at}>
                {new Date(a.created_at).toLocaleDateString("pt-BR")}
              </time>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
