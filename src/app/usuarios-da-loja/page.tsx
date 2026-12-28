"use client";
import { useEffect, useState } from "react";

// Usuários da loja (só login especial/admin): tabela só de nomes;
// tocando num nome abre a paginazinha da pessoa com número, últimos
// pedidos, avaliações e redefinição de senha para recuperação.
// A senha atual nunca aparece (fica guardada só como código seguro).
type Usuario = { id: string; nome: string; telefone: string; created_at?: string };
type Pedido = { id: string; codigo?: string; total: number; status: string; criado_em: string };
type Avaliacao = { id: string; nota: number; comentario?: string; created_at: string };

export default function UsuariosDaLoja() {
  const [usuarios, setUsuarios] = useState<Usuario[] | null>(null);
  const [erro, setErro] = useState("");
  const [aberto, setAberto] = useState<Usuario | null>(null);
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [avaliacoes, setAvaliacoes] = useState<Avaliacao[]>([]);
  const [senhaNova, setSenhaNova] = useState("");
  const [recado, setRecado] = useState("");

  useEffect(() => {
    void fetch("/api/admin/usuarios", { cache: "no-store" })
      .then((r) => r.json().catch(() => null))
      .then((d) => {
        if (d?.ok) setUsuarios(d.usuarios);
        else setErro(d?.erro ?? "A edição ainda não está liberada nesta loja.");
      })
      .catch(() => setErro("A edição ainda não está liberada nesta loja."));
  }, []);

  async function abrir(u: Usuario) {
    setAberto(u); setPedidos([]); setAvaliacoes([]); setRecado(""); setSenhaNova("");
    const d = await fetch(`/api/admin/usuarios?id=${encodeURIComponent(u.id)}`, { cache: "no-store" })
      .then((r) => r.json().catch(() => null)).catch(() => null);
    if (d?.ok) { setPedidos(d.pedidos ?? []); setAvaliacoes(d.avaliacoes ?? []); }
  }

  async function redefinir() {
    if (!aberto) return;
    const r = await fetch("/api/admin/usuarios", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ id: aberto.id, senha: senhaNova }),
    });
    const d = await r.json().catch(() => null);
    setRecado(d?.ok
      ? `Senha nova definida. Passe para ${aberto.nome} pelo WhatsApp: ela entra com o número dela e essa senha.`
      : d?.erro ?? "Não foi possível redefinir agora.");
    if (d?.ok) setSenhaNova("");
  }

  if (aberto) {
    return (
      <>
        <h1 className="titulo-pagina">{aberto.nome}</h1>
        <section className="bloco">
          <p><strong>Número:</strong> {aberto.telefone}</p>
          <p className="ajuda">A senha atual não aparece porque fica guardada de forma segura. Para recuperar, defina uma senha nova abaixo.</p>
          <div className="campo-grupo">
            <label className="rotulo" htmlFor="senha-nova">Senha nova para {aberto.nome}</label>
            <input id="senha-nova" className="campo" type="text" value={senhaNova}
              onChange={(e) => setSenhaNova(e.target.value)} placeholder="Ex.: bolo123" autoComplete="off" />
          </div>
          <button type="button" className="botao botao-principal" onClick={redefinir}>Definir senha nova</button>
          {recado ? <p className="alerta alerta-info" role="status">{recado}</p> : null}
        </section>
        <section className="bloco">
          <h2 className="bloco-titulo">Últimos pedidos</h2>
          {pedidos.length === 0 ? <p className="ajuda">Nenhum pedido ainda.</p> : (
            <ul>{pedidos.map((p) => (
              <li key={p.id}>{new Date(p.criado_em).toLocaleDateString("pt-BR")} — R$ {Number(p.total).toFixed(2).replace(".", ",")} — {p.status}</li>
            ))}</ul>
          )}
        </section>
        <section className="bloco">
          <h2 className="bloco-titulo">Avaliações</h2>
          {avaliacoes.length === 0 ? <p className="ajuda">Nenhuma avaliação ainda.</p> : (
            <ul>{avaliacoes.map((a) => (
              <li key={a.id}>{"★".repeat(a.nota)} {a.comentario ?? ""}</li>
            ))}</ul>
          )}
        </section>
        <button type="button" className="botao botao-secundario" onClick={() => setAberto(null)}>
          Voltar para a lista de nomes
        </button>
      </>
    );
  }

  return (
    <>
      <h1 className="titulo-pagina">Usuários</h1>
      {erro ? <p className="alerta" role="status">{erro}</p> : null}
      {usuarios === null && !erro ? <p className="carregando" role="status">Carregando…</p> : null}
      {usuarios && usuarios.length === 0 ? <p className="ajuda">Ninguém criou conta ainda.</p> : null}
      <div className="bloco">
        {(usuarios ?? []).map((u) => (
          <button key={u.id} type="button" className="botao botao-secundario"
            style={{ display: "block", width: "100%", textAlign: "left", marginBottom: 8 }}
            onClick={() => abrir(u)}>
            {u.nome}
          </button>
        ))}
      </div>
    </>
  );
}
