"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CATEGORIAS, type Categoria, type Produto } from "@/data/catalogo";
import type { Grupo } from "@/data/adicionais";
import { buscarConta } from "@/lib/conta";
import { limparCacheCatalogo } from "@/lib/catalogo-cliente";
import { tocarSom } from "@/lib/sons";
import { confirmar } from "@/components/Confirmar";

// Edição inline de produto (fase B): botão "Editar" discreto em cada
// card e "Adicionar produto" no fim de cada categoria, visíveis
// SOMENTE para a dona logada como admin (telefone em ADMIN_TELEFONES,
// conferido no servidor em toda chamada). A folha segue o design da
// loja (mobile primeiro, mesma folha da fase A): nome, preço (ou
// preço a confirmar), categoria, descrição, pausar/reativar
// (esgotado — excluir nunca apaga) e trocar foto com prévia.
// Salvar/confirmação/erro acontecem na própria folha; ao salvar, o
// cardápio recarrega os dados sem sair da página nem perder o modo
// edição. Quem não é admin não vê botão nenhum.

function useAdmin(): boolean {
  const [admin, setAdmin] = useState(false);
  const conferir = useCallback(() => {
    void buscarConta().then((c) => setAdmin(c?.admin === true));
  }, []);
  useEffect(() => {
    conferir();
    window.addEventListener("conta-mudou", conferir);
    return () => window.removeEventListener("conta-mudou", conferir);
  }, [conferir]);
  return admin;
}

function precoParaTexto(preco: number | null): string {
  return preco === null ? "" : preco.toFixed(2).replace(".", ",");
}

// "14,90" / "14.90" / "14" -> 14.9; vazio/inválido -> null.
function textoParaPreco(texto: string): number | null {
  const limpo = texto.trim().replace(/\s/g, "").replace(",", ".");
  if (!limpo || !/^\d+(\.\d{1,2})?$/.test(limpo)) return null;
  const valor = Number(limpo);
  return Number.isFinite(valor) ? valor : null;
}

function FolhaProduto({
  produto,
  categoriaInicial,
  fechar,
}: {
  produto: Produto | null; // null = produto novo
  categoriaInicial: string;
  fechar: () => void;
}) {
  const router = useRouter();
  const [liberado, setLiberado] = useState<boolean | null>(null);
  const [categorias, setCategorias] = useState<Categoria[]>(CATEGORIAS);
  const [nome, setNome] = useState(produto?.nome ?? "");
  const [categoria, setCategoria] = useState(produto?.categoria ?? categoriaInicial);
  const [precoTexto, setPrecoTexto] = useState(precoParaTexto(produto?.preco ?? null));
  const [aConfirmar, setAConfirmar] = useState(produto ? produto.preco === null : false);
  const [descricao, setDescricao] = useState(produto?.observacao ?? "");
  const [pausado, setPausado] = useState(produto?.pausado === true);
  const [destaque, setDestaque] = useState(produto?.destaque === true);
  const [selo, setSelo] = useState(produto?.selo ?? "");
  const [precoAntigoTexto, setPrecoAntigoTexto] = useState(precoParaTexto(produto?.precoAntigo ?? null));
  const [grupos, setGrupos] = useState<Grupo[]>(() =>
    (produto?.grupos ?? []).map((g) => ({ ...g, opcoes: g.opcoes.map((o) => ({ ...o })) }))
  );
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [previa, setPrevia] = useState<string | null>(produto?.foto ?? null);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const [salvo, setSalvo] = useState("");
  const primeiroCampo = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") fechar();
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [fechar]);

  useEffect(() => {
    let vivo = true;
    void fetch("/api/admin/categorias", { cache: "no-store" })
      .then((r) => r.json().catch(() => null))
      .then((d) => {
        if (vivo && Array.isArray(d?.categorias) && d.categorias.length) {
          setCategorias(d.categorias);
        }
      })
      .catch(() => undefined);
    void fetch("/api/admin/produto", { cache: "no-store" })
      .then((r) => r.json().catch(() => null))
      .then((d) => {
        if (vivo) setLiberado(d?.liberado === true);
      })
      .catch(() => {
        if (vivo) setLiberado(false);
      });
    window.setTimeout(() => primeiroCampo.current?.focus(), 60);
    return () => {
      vivo = false;
    };
  }, []);

  useEffect(() => {
    if (!arquivo) return;
    const url = URL.createObjectURL(arquivo);
    setPrevia(url);
    return () => URL.revokeObjectURL(url);
  }, [arquivo]);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    setSalvo("");
    if (nome.trim().length < 2) {
      setErro("Informe o nome do produto.");
      return;
    }
    const preco = aConfirmar ? null : textoParaPreco(precoTexto);
    if (!aConfirmar && preco === null) {
      setErro("Informe o preço (ex.: 14,90) ou marque preço a confirmar.");
      return;
    }
    const precoAntigo = precoAntigoTexto.trim() ? textoParaPreco(precoAntigoTexto) : null;
    if (precoAntigoTexto.trim() && precoAntigo === null) {
      setErro("Informe um preço antigo válido ou deixe em branco.");
      return;
    }
    if (precoAntigo !== null && preco !== null && precoAntigo <= preco) {
      setErro("O preço antigo precisa ser maior que o preço atual.");
      return;
    }
    if (arquivo && arquivo.size > 5 * 1024 * 1024) {
      setErro("A foto passa de 5 MB. Envie uma foto menor.");
      return;
    }
    setSalvando(true);
    try {
      const r = await fetch("/api/admin/produto", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          slug: produto?.slug ?? null,
          nome: nome.trim(),
          categoria,
          preco,
          observacao: descricao.trim(),
          pausado,
          destaque,
          selo,
          precoAntigo,
          grupos: grupos
            .map((g) => ({
              ...g,
              titulo: g.titulo.trim(),
              opcoes: g.opcoes
                .map((o) => ({ nome: o.nome.trim(), ...(o.preco !== undefined ? { preco: o.preco } : {}) }))
                .filter((o) => o.nome),
            }))
            .filter((g) => g.titulo && g.opcoes.length > 0),
        }),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok || !d?.ok) {
        setErro(d?.erro ?? "Não foi possível salvar agora. Tente novamente.");
        return;
      }
      const slug = String(d.produto?.slug ?? produto?.slug ?? "");
      if (arquivo && slug) {
        const forma = new FormData();
        forma.set("slug", slug);
        forma.set("foto", arquivo);
        const rf = await fetch("/api/admin/produto/foto", {
          method: "POST",
          body: forma,
        });
        const df = await rf.json().catch(() => null);
        if (!rf.ok || !df?.ok) {
          // Produto salvou; só a foto não. Recado claro na folha e o
          // cardápio já atualiza com o resto.
          limparCacheCatalogo();
          router.refresh();
          setErro(df?.erro ?? "O produto foi salvo, mas a foto não subiu. Tente trocar a foto de novo.");
          return;
        }
      }
      limparCacheCatalogo();
      setSalvo(
        pausado
          ? "Produto pausado. Ele saiu do cardápio do cliente."
          : produto
            ? "Produto salvo. O cardápio já está atualizado."
            : "Produto adicionado ao cardápio."
      );
      router.refresh();
      window.setTimeout(fechar, 1400);
    } catch {
      setErro("Sem conexão. Confira sua internet e tente novamente.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div
      className="editar-loja-fundo"
      role="dialog"
      aria-modal="true"
      aria-label={produto ? `Editar ${produto.nome}` : "Adicionar produto"}
      onClick={fechar}
    >
      <form
        className="editar-loja-folha"
        onClick={(e) => e.stopPropagation()}
        onSubmit={salvar}
        noValidate
      >
        <h2 className="editar-loja-titulo">
          {produto ? "Editar produto" : "Adicionar produto"}
        </h2>
        {liberado === false && (
          <p className="editar-loja-aviso" role="status">
            A edição ainda não está liberada nesta loja. Assim que
            liberar, salvar aqui passa a funcionar.
          </p>
        )}

        <label className="editar-loja-campo">
          <span>Nome do produto</span>
          <input
            ref={primeiroCampo}
            type="text"
            value={nome}
            maxLength={120}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Ex.: Bolo de cenoura"
          />
        </label>

        <div className="editar-produto-preco">
          <label className="editar-loja-campo">
            <span>Preço (R$)</span>
            <input
              type="text"
              inputMode="decimal"
              value={precoTexto}
              disabled={aConfirmar}
              onChange={(e) => setPrecoTexto(e.target.value)}
              placeholder="14,90"
            />
          </label>
          <label className={`editar-loja-dia${aConfirmar ? " marcado" : ""}`}>
            <input
              type="checkbox"
              checked={aConfirmar}
              onChange={(e) => setAConfirmar(e.target.checked)}
            />
            Preço a confirmar
          </label>
        </div>

        <label className="editar-loja-campo">
          <span>Categoria</span>
          <select
            className="editar-produto-select"
            value={categoria}
            onChange={(e) => setCategoria(e.target.value)}
          >
            {categorias.map((c) => (
              <option key={c.slug} value={c.slug}>{c.nome}</option>
            ))}
          </select>
        </label>

        <div className="editar-produto-preco">
          <label className="editar-loja-campo">
            <span>Selo no card</span>
            <select
              className="editar-produto-select"
              value={selo}
              onChange={(e) => setSelo(e.target.value)}
            >
              <option value="">Nenhum</option>
              <option value="mais-vendido">Mais vendido</option>
              <option value="novo">Novo</option>
            </select>
          </label>
          <label className="editar-loja-campo">
            <span>Preço antigo (promoção)</span>
            <input
              type="text"
              inputMode="decimal"
              value={precoAntigoTexto}
              onChange={(e) => setPrecoAntigoTexto(e.target.value)}
              placeholder="Ex.: 19,90"
            />
          </label>
        </div>
        <small>Preço antigo maior que o atual mostra a promoção no card. Em branco = sem promoção.</small>

        <label className="editar-loja-campo">
          <span>Descrição</span>
          <textarea
            value={descricao}
            maxLength={500}
            rows={3}
            onChange={(e) => setDescricao(e.target.value)}
            placeholder="Ex.: Bolo caseiro de cenoura sem cobertura, aprox. 550g."
          />
          <small className="editar-loja-contador">{descricao.trim().length}/500</small>
        </label>

        <div className="editar-produto-foto">
          {previa ? (
            // Prévia local (arquivo escolhido ou foto atual): <img>
            // comum, sem otimizador, para mostrar na hora.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={previa} alt="Foto do produto" width={84} height={84} />
          ) : (
            <span className="editar-produto-sem-foto">Sem foto</span>
          )}
          <label className="botao botao-secundario editar-produto-trocar-foto">
            {previa ? "Trocar foto" : "Adicionar foto"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              hidden
              onChange={(e) => setArquivo(e.target.files?.[0] ?? null)}
            />
          </label>
        </div>


        <div className="editar-grupos">
          <span className="editar-grupos-titulo">Tamanhos e complementos</span>
          {grupos.map((g, gi) => (
            <div key={gi} className="editar-grupo">
              <div className="editar-grupo-cabeca">
                <input type="text" value={g.titulo} maxLength={60} aria-label="Nome do grupo"
                  onChange={(e) => setGrupos(grupos.map((x, i) => i === gi ? { ...x, titulo: e.target.value } : x))} />
                <button type="button" className="botao botao-remover"
                  onClick={() => setGrupos(grupos.filter((_, i) => i !== gi))}>Excluir grupo</button>
              </div>
              <label className="editar-grupo-opcao">
                <input type="checkbox" checked={g.min >= 1}
                  onChange={(e) => setGrupos(grupos.map((x, i) => i === gi ? { ...x, min: e.target.checked ? 1 : 0 } : x))} />
                Obrigatório escolher
              </label>
              <label className="editar-grupo-opcao">
                <input type="checkbox" checked={g.definePreco === true}
                  onChange={(e) => setGrupos(grupos.map((x, i) => i === gi ? { ...x, definePreco: e.target.checked || undefined } : x))} />
                O preço da opção é o preço do produto (tamanho)
              </label>
              {g.opcoes.map((o, oi) => (
                <div key={oi} className="editar-grupo-linha">
                  <input type="text" value={o.nome} maxLength={60} placeholder="Ex.: Grande (G)" aria-label="Nome da opção"
                    onChange={(e) => setGrupos(grupos.map((x, i) => i === gi
                      ? { ...x, opcoes: x.opcoes.map((y, j) => j === oi ? { ...y, nome: e.target.value } : y) } : x))} />
                  <input type="text" inputMode="decimal" aria-label="Preço da opção" placeholder="0,00"
                    value={o.preco === undefined ? "" : String(o.preco).replace(".", ",")}
                    onChange={(e) => {
                      const v = textoParaPreco(e.target.value);
                      setGrupos(grupos.map((x, i) => i === gi
                        ? { ...x, opcoes: x.opcoes.map((y, j) => j === oi ? { nome: y.nome, ...(v !== null ? { preco: v } : {}) } : y) } : x));
                    }} />
                  <button type="button" className="botao botao-remover" aria-label="Excluir opção"
                    onClick={() => setGrupos(grupos.map((x, i) => i === gi
                      ? { ...x, opcoes: x.opcoes.filter((_, j) => j !== oi) } : x))}>×</button>
                </div>
              ))}
              <button type="button" className="botao botao-secundario"
                onClick={() => setGrupos(grupos.map((x, i) => i === gi
                  ? { ...x, opcoes: [...x.opcoes, { nome: "" }] } : x))}>
                + Adicionar opção
              </button>
            </div>
          ))}
          <div className="editar-grupos-botoes">
            <button type="button" className="botao botao-secundario"
              onClick={() => setGrupos([...grupos, {
                id: `tamanho-${Date.now()}`, titulo: "Escolha o tamanho", min: 1, max: 1,
                tipo: "unica", definePreco: true,
                opcoes: [{ nome: "Pequeno (P)" }, { nome: "Grande (G)" }],
              }])}>
              + Tamanhos P e G
            </button>
            <button type="button" className="botao botao-secundario"
              onClick={() => setGrupos([...grupos, {
                id: `complementos-${Date.now()}`, titulo: "Complementos", min: 0, max: 10,
                tipo: "quantidade", opcoes: [{ nome: "" }],
              }])}>
              + Complementos
            </button>
          </div>
          <small>Preço vazio na opção = sem custo extra. Em tamanho, preencha o preço de cada um.</small>
        </div>

        <label className={`editar-loja-modo${destaque ? " marcado" : ""}`}>
          <input
            type="checkbox"
            checked={destaque}
            onChange={(e) => setDestaque(e.target.checked)}
          />
          <span>
            <strong>Produto em destaque</strong>
            <small>
              Entra no carrossel de destaques do começo da tela inicial.
            </small>
          </span>
        </label>

        <label className={`editar-loja-modo${pausado ? " marcado" : ""}`}>
          <input
            type="checkbox"
            checked={pausado}
            onChange={(e) => setPausado(e.target.checked)}
          />
          <span>
            <strong>Pausado (esgotado)</strong>
            <small>
              Some do cardápio do cliente até você reativar. Nada é apagado.
            </small>
          </span>
        </label>

        {erro && <p className="editar-loja-erro" role="alert">{erro}</p>}
        {salvo && <p className="editar-loja-salvo" role="status">{salvo}</p>}
        <div className="editar-loja-botoes">
          <button type="button" className="botao botao-secundario" onClick={fechar}>
            Cancelar
          </button>
          <button
            type="submit"
            className="botao botao-principal"
            disabled={salvando || liberado === false}
          >
            {salvando ? "Salvando…" : "Salvar"}
          </button>
        </div>
      </form>
    </div>
  );
}

export function BotaoEditarProduto({ produto }: { produto: Produto }) {
  const admin = useAdmin();
  const [aberta, setAberta] = useState(false);
  const fechar = useCallback(() => setAberta(false), []);
  if (!admin) return null;
  return (
    <>
      <button
        type="button"
        className="editar-produto-botao"
        onClick={() => setAberta(true)}
        aria-haspopup="dialog"
        aria-label={`Editar ${produto.nome}`}
      >
        Editar
      </button>
      {aberta && (
        <FolhaProduto produto={produto} categoriaInicial={produto.categoria} fechar={fechar} />
      )}
    </>
  );
}

export function BotaoAdicionarProduto({ categoria }: { categoria: string }) {
  const admin = useAdmin();
  const [aberta, setAberta] = useState(false);
  const fechar = useCallback(() => setAberta(false), []);
  if (!admin) return null;
  return (
    <>
      <button
        type="button"
        className="editar-produto-adicionar"
        onClick={() => setAberta(true)}
        aria-haspopup="dialog"
      >
        + Adicionar produto
      </button>
      {aberta && (
        <FolhaProduto produto={null} categoriaInicial={categoria} fechar={fechar} />
      )}
    </>
  );
}

// Adicionar categoria nova pelo login especial: botão no fim do
// cardápio, só para a dona logada. Nome + emoji opcional; a categoria
// entra no fim do trilho e já aceita produto novo nela.
export function BotaoAdicionarCategoria() {
  const admin = useAdmin();
  const router = useRouter();
  const [aberta, setAberta] = useState(false);
  const [nome, setNome] = useState("");
  const [emoji, setEmoji] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  if (!admin) return null;

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    if (nome.trim().length < 2) {
      setErro("Informe o nome da categoria.");
      return;
    }
    setSalvando(true);
    try {
      const r = await fetch("/api/admin/categorias", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ nome: nome.trim(), emoji: emoji.trim() }),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok || !d?.ok) {
        setErro(d?.erro ?? "Não foi possível adicionar a categoria agora.");
        return;
      }
      setNome("");
      setEmoji("");
      setAberta(false);
      limparCacheCatalogo();
      router.refresh();
    } catch {
      setErro("Sem conexão. Confira sua internet e tente novamente.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <>
      <button
        type="button"
        className="editar-produto-adicionar"
        onClick={() => setAberta(true)}
        aria-haspopup="dialog"
      >
        + Adicionar categoria
      </button>
      {aberta && (
        <div className="editar-loja-fundo" role="dialog" aria-modal="true" aria-label="Adicionar categoria">
          <form className="editar-loja-folha" onSubmit={salvar}>
            <h2 className="editar-loja-titulo">Nova categoria</h2>
            <label className="editar-loja-campo">
              <span>Nome da categoria</span>
              <input
                value={nome}
                maxLength={80}
                onChange={(e) => setNome(e.target.value)}
                placeholder="Ex.: Salgados"
                autoFocus
                required
              />
            </label>
            <label className="editar-loja-campo">
              <span>Emoji (opcional)</span>
              <input
                value={emoji}
                maxLength={8}
                onChange={(e) => setEmoji(e.target.value)}
                placeholder="Ex.: 🧀"
              />
            </label>
            {erro ? <p className="editar-loja-erro" role="alert">{erro}</p> : null}
            <div className="editar-loja-botoes">
              <button type="button" className="botao botao-secundario" onClick={() => setAberta(false)}>
                Cancelar
              </button>
              <button type="submit" className="botao botao-principal" disabled={salvando}>
                {salvando ? "Adicionando…" : "Adicionar categoria"}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}

// Pausar/despausar direto abaixo do preço, sem abrir o Editar:
// um toque e o produto some/volta para o cliente na hora.
export function BotaoPausarProduto({ produto }: { produto: Produto }) {
  const admin = useAdmin();
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState(false);
  if (!admin) return null;
  const pausado = produto.pausado === true;

  async function alternar() {
    setOcupado(true);
    setErro(false);
    try {
      const r = await fetch("/api/admin/produto/pausar", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ slug: produto.slug, pausado: !pausado }),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok || !d?.ok) {
        setErro(true);
        return;
      }
      limparCacheCatalogo();
      router.refresh();
    } catch {
      setErro(true);
    } finally {
      setOcupado(false);
    }
  }

  return (
    <button
      type="button"
      className={`editar-produto-botao editar-produto-pausar${pausado ? " despausar" : ""}`}
      onClick={alternar}
      disabled={ocupado}
      aria-label={`${produto.nome}: ${pausado ? "pausado, toque para ativar" : "ativo, toque para pausar"}`} aria-pressed={!pausado}
    >
      {ocupado ? "Aguarde…" : erro ? "Tentar de novo" : pausado ? "○ Pausado" : "● Ativo"}
    </button>
  );
}

// Setinhas de ordem (login especial): produto sobe/desce na categoria,
// categoria sobe/desce no trilho. Som de clique da animação 44.
function useMover(tipo: "produto" | "categoria", slug: string) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false);
  const mover = useCallback(async (direcao: -1 | 1) => {
    setOcupado(true);
    tocarSom("quantidade");
    try {
      const r = await fetch("/api/admin/ordem", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ tipo, slug, direcao }),
      });
      const d = await r.json().catch(() => null);
      if (r.ok && d?.ok) {
        limparCacheCatalogo();
        router.refresh();
      } else {
        tocarSom("erro");
      }
    } catch {
      tocarSom("erro");
    } finally {
      setOcupado(false);
    }
  }, [tipo, slug, router]);
  return { mover, ocupado };
}

export function SetinhasProduto({ produto }: { produto: Produto }) {
  const admin = useAdmin();
  const { mover, ocupado } = useMover("produto", produto.slug);
  if (!admin) return null;
  return (
    <span className="ordem-setinhas">
      <button type="button" disabled={ocupado} onClick={() => mover(-1)}
        aria-label={`Subir ${produto.nome} na categoria`}>↑</button>
      <button type="button" disabled={ocupado} onClick={() => mover(1)}
        aria-label={`Descer ${produto.nome} na categoria`}>↓</button>
    </span>
  );
}

// Controles da categoria no título da seção (login especial):
// setinhas de ordem, renomear e excluir (só sem produtos).
export function ControlesCategoria({ categoria }: { categoria: Categoria }) {
  const admin = useAdmin();
  const router = useRouter();
  const { mover, ocupado } = useMover("categoria", categoria.slug);
  const [renomeando, setRenomeando] = useState(false);
  const [nome, setNome] = useState(categoria.nome);
  const [emoji, setEmoji] = useState(categoria.emoji ?? "");
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);
  if (!admin) return null;

  async function renomear(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    if (nome.trim().length < 2) {
      setErro("Informe o nome da categoria.");
      return;
    }
    setSalvando(true);
    try {
      const r = await fetch("/api/admin/categorias", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ slug: categoria.slug, nome: nome.trim(), emoji: emoji.trim() }),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok || !d?.ok) {
        setErro(d?.erro ?? "Não foi possível renomear agora.");
        tocarSom("erro");
        return;
      }
      tocarSom("cupom");
      setRenomeando(false);
      limparCacheCatalogo();
      router.refresh();
    } catch {
      setErro("Sem conexão. Confira sua internet e tente novamente.");
    } finally {
      setSalvando(false);
    }
  }

  async function excluir() {
    const ok = await confirmar(
      `Excluir a categoria "${categoria.nome}"? Só funciona se ela estiver sem produtos.`,
      "Excluir categoria",
      true
    );
    if (!ok) return;
    try {
      const r = await fetch("/api/admin/categorias", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ slug: categoria.slug }),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok || !d?.ok) {
        setErro(d?.erro ?? "Não foi possível excluir agora.");
        tocarSom("erro");
        return;
      }
      tocarSom("remover");
      limparCacheCatalogo();
      router.refresh();
    } catch {
      setErro("Sem conexão. Confira sua internet e tente novamente.");
    }
  }

  return (
    <>
      <span className="ordem-setinhas categoria-controles">
        <button type="button" disabled={ocupado} onClick={() => mover(-1)}
          aria-label={`Subir a categoria ${categoria.nome}`}>↑</button>
        <button type="button" disabled={ocupado} onClick={() => mover(1)}
          aria-label={`Descer a categoria ${categoria.nome}`}>↓</button>
        <button type="button" onClick={() => { setNome(categoria.nome); setEmoji(categoria.emoji ?? ""); setErro(""); setRenomeando(true); }}>
          Renomear
        </button>
        <button type="button" className="perigo" onClick={excluir}>
          Excluir
        </button>
      </span>
      {erro && !renomeando ? <p className="editar-loja-erro" role="alert">{erro}</p> : null}
      {renomeando && (
        <div className="editar-loja-fundo" role="dialog" aria-modal="true" aria-label="Renomear categoria">
          <form className="editar-loja-folha" onSubmit={renomear}>
            <h2 className="editar-loja-titulo">Renomear categoria</h2>
            <label className="editar-loja-campo">
              <span>Nome da categoria</span>
              <input value={nome} maxLength={80} autoFocus required
                onChange={(e) => setNome(e.target.value)} />
            </label>
            <label className="editar-loja-campo">
              <span>Emoji (opcional)</span>
              <input value={emoji} maxLength={8}
                onChange={(e) => setEmoji(e.target.value)} placeholder="Ex.: 🧀" />
            </label>
            {erro ? <p className="editar-loja-erro" role="alert">{erro}</p> : null}
            <div className="editar-loja-botoes">
              <button type="button" className="botao botao-secundario" onClick={() => setRenomeando(false)}>
                Cancelar
              </button>
              <button type="submit" className="botao botao-principal" disabled={salvando}>
                {salvando ? "Salvando…" : "Salvar nome"}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
