"use client";
import { useCallback, useEffect, useState } from "react";
import { ConviteAcessoLoja, useAcessoLoja } from "@/components/AcessoLoja";
import { confirmar } from "@/components/Confirmar";
import { formatarPreco } from "@/data/catalogo";
import type { CupomLoja, TipoCupom } from "@/lib/loja-admin-validacao";

// Cupons da loja dentro da própria loja (fase C), no design dela e
// mobile primeiro — sem painel. Só a dona logada como admin vê e
// mexe; visitante e cliente comum veem só o convite para entrar
// (e a API recusa qualquer chamada deles sem devolver cupom
// nenhum). Pausar/reativar pede confirmação no design da página.
// O contador de usos é só leitura aqui: quem consome é o registro
// do pedido, de forma atômica no servidor.

function lerNumero(texto: string): number | null {
  const limpo = texto.trim().replace(/\./g, "").replace(",", ".");
  if (!limpo) return null;
  const n = Number(limpo);
  return Number.isFinite(n) ? n : null;
}

function textoNumero(valor: number): string {
  return String(valor).replace(".", ",");
}

function rotuloDesconto(cupom: CupomLoja): string {
  return cupom.tipo === "porcentagem"
    ? `${textoNumero(cupom.valor)}% de desconto`
    : `${formatarPreco(cupom.valor)} de desconto`;
}

type Edicao = { valor: string; minimo: string; limite: string };

export function CuponsLoja() {
  const acesso = useAcessoLoja();
  const [cupons, setCupons] = useState<CupomLoja[]>([]);
  const [liberado, setLiberado] = useState<boolean | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [editandoId, setEditandoId] = useState<number | null>(null);
  const [edicao, setEdicao] = useState<Edicao>({ valor: "", minimo: "", limite: "" });

  const [codigo, setCodigo] = useState("");
  const [tipo, setTipo] = useState<TipoCupom>("porcentagem");
  const [valor, setValor] = useState("");
  const [minimo, setMinimo] = useState("");
  const [limite, setLimite] = useState("");

  const carregar = useCallback(async () => {
    setCarregando(true);
    try {
      const r = await fetch("/api/admin/cupons", { cache: "no-store" });
      const d = await r.json().catch(() => null);
      if (!r.ok || !d?.ok) {
        setErro(d?.erro ?? "Não foi possível carregar os cupons agora. Tente de novo.");
        return;
      }
      setLiberado(d.liberado === true);
      setCupons(Array.isArray(d.cupons) ? d.cupons : []);
    } catch {
      setErro("Sem conexão. Confira sua internet e tente novamente.");
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    if (acesso === "admin") void carregar();
  }, [acesso, carregar]);

  async function criar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    setAviso("");
    const valorNumero = lerNumero(valor);
    if (!codigo.trim()) {
      setErro("Informe o código do cupom, do jeito que o cliente vai digitar.");
      return;
    }
    if (valorNumero === null || valorNumero <= 0) {
      setErro("Informe o valor do desconto, maior que zero.");
      return;
    }
    if (tipo === "porcentagem" && valorNumero > 100) {
      setErro("Cupom de porcentagem vai no máximo até 100%.");
      return;
    }
    const minimoNumero = minimo.trim() ? lerNumero(minimo) : 0;
    if (minimoNumero === null || minimoNumero < 0) {
      setErro("O pedido mínimo precisa ser um valor válido, de zero para cima.");
      return;
    }
    const limiteNumero = limite.trim() ? lerNumero(limite) : null;
    if (limite.trim() && (limiteNumero === null
      || !Number.isInteger(limiteNumero) || limiteNumero <= 0)) {
      setErro("O limite de usos precisa ser um número inteiro maior que zero, ou ficar vazio para não ter limite.");
      return;
    }
    setSalvando(true);
    try {
      const r = await fetch("/api/admin/cupons", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          codigo: codigo.trim(),
          tipo,
          valor: valorNumero,
          minimo: minimoNumero,
          limiteUsos: limiteNumero,
        }),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok || !d?.ok || !d.cupom) {
        setErro(d?.erro ?? "Não foi possível criar o cupom agora. Tente novamente.");
        return;
      }
      setCupons((atual) => [d.cupom, ...atual]);
      setAviso(`Cupom ${d.cupom.codigo} criado e já valendo na loja.`);
      setCodigo("");
      setValor("");
      setMinimo("");
      setLimite("");
    } catch {
      setErro("Sem conexão. Confira sua internet e tente novamente.");
    } finally {
      setSalvando(false);
    }
  }

  async function alternarAtivo(cupom: CupomLoja) {
    const acao = cupom.ativo ? "Pausar" : "Reativar";
    const confirmou = await confirmar(
      cupom.ativo
        ? `Pausar o cupom ${cupom.codigo}? Ele para de valer na hora, mas continua guardado aqui.`
        : `Reativar o cupom ${cupom.codigo}? Ele volta a valer na loja.`,
      acao
    );
    if (!confirmou) return;
    setErro("");
    setAviso("");
    setSalvando(true);
    try {
      const r = await fetch("/api/admin/cupons", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: cupom.id, ativo: !cupom.ativo }),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok || !d?.ok || !d.cupom) {
        setErro(d?.erro ?? "Não foi possível mudar o cupom agora. Tente novamente.");
        return;
      }
      setCupons((atual) => atual.map((c) => (c.id === cupom.id ? d.cupom : c)));
      setAviso(cupom.ativo
        ? `Cupom ${cupom.codigo} pausado.`
        : `Cupom ${cupom.codigo} reativado e já valendo.`);
    } catch {
      setErro("Sem conexão. Confira sua internet e tente novamente.");
    } finally {
      setSalvando(false);
    }
  }

  function abrirEdicao(cupom: CupomLoja) {
    setEditandoId(cupom.id);
    setEdicao({
      valor: textoNumero(cupom.valor),
      minimo: textoNumero(cupom.minimo),
      limite: cupom.limiteUsos === null ? "" : String(cupom.limiteUsos),
    });
    setErro("");
    setAviso("");
  }

  async function salvarEdicao(cupom: CupomLoja) {
    setErro("");
    setAviso("");
    const valorNumero = lerNumero(edicao.valor);
    if (valorNumero === null || valorNumero <= 0) {
      setErro("Informe o valor do desconto, maior que zero.");
      return;
    }
    if (cupom.tipo === "porcentagem" && valorNumero > 100) {
      setErro("Cupom de porcentagem vai no máximo até 100%.");
      return;
    }
    const minimoNumero = edicao.minimo.trim() ? lerNumero(edicao.minimo) : 0;
    if (minimoNumero === null || minimoNumero < 0) {
      setErro("O pedido mínimo precisa ser um valor válido, de zero para cima.");
      return;
    }
    const limiteNumero = edicao.limite.trim() ? lerNumero(edicao.limite) : null;
    if (edicao.limite.trim() && (limiteNumero === null
      || !Number.isInteger(limiteNumero) || limiteNumero <= 0)) {
      setErro("O limite de usos precisa ser um número inteiro maior que zero, ou ficar vazio para não ter limite.");
      return;
    }
    setSalvando(true);
    try {
      const r = await fetch("/api/admin/cupons", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          id: cupom.id,
          valor: valorNumero,
          minimo: minimoNumero,
          limiteUsos: limiteNumero,
        }),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok || !d?.ok || !d.cupom) {
        setErro(d?.erro ?? "Não foi possível salvar o cupom agora. Tente novamente.");
        return;
      }
      setCupons((atual) => atual.map((c) => (c.id === cupom.id ? d.cupom : c)));
      setEditandoId(null);
      setAviso(`Cupom ${cupom.codigo} atualizado.`);
    } catch {
      setErro("Sem conexão. Confira sua internet e tente novamente.");
    } finally {
      setSalvando(false);
    }
  }

  if (acesso === "carregando") {
    return (
      <section className="secao">
        <h1 className="titulo-pagina">Cupons da loja</h1>
        <p className="loja-admin-ajuda">Carregando…</p>
      </section>
    );
  }
  if (acesso !== "admin") return <ConviteAcessoLoja titulo="Cupons da loja" />;

  const semLiberar = liberado === false;

  return (
    <section className="secao">
      <h1 className="titulo-pagina">Cupons da loja</h1>
      <p className="loja-admin-ajuda">
        Crie um cupom e passe o código para os clientes digitarem ao
        finalizar o pedido. Pausar faz o cupom parar de valer na
        hora, sem apagar nada.
      </p>

      {semLiberar && (
        <p className="editar-loja-aviso" role="status">
          A edição ainda não está liberada nesta loja. Assim que
          liberar, dá para criar e pausar cupons por esta tela.
        </p>
      )}
      {erro && <p className="editar-loja-erro" role="alert">{erro}</p>}
      {aviso && <p className="editar-loja-salvo" role="status">{aviso}</p>}

      <form className="loja-admin-cartao loja-admin-form" onSubmit={criar} noValidate>
        <h2 className="loja-admin-form-titulo">Novo cupom</h2>
        <label className="editar-loja-campo">
          <span>Código do cupom</span>
          <input
            value={codigo}
            maxLength={40}
            autoCapitalize="characters"
            autoComplete="off"
            placeholder="Ex.: BOLO10"
            disabled={semLiberar || salvando}
            onChange={(e) => setCodigo(e.target.value)}
          />
          <small className="loja-admin-ajuda-campo">
            Letras, números, hífen ou underline, sem espaços.
          </small>
        </label>
        <div className="loja-admin-form-grade">
          <label className="editar-loja-campo">
            <span>Desconto em</span>
            <select
              className="editar-produto-select"
              value={tipo}
              disabled={semLiberar || salvando}
              onChange={(e) => setTipo(e.target.value as TipoCupom)}
            >
              <option value="porcentagem">Porcentagem (%)</option>
              <option value="reais">Reais (R$)</option>
            </select>
          </label>
          <label className="editar-loja-campo">
            <span>{tipo === "porcentagem" ? "Valor (%)" : "Valor (R$)"}</span>
            <input
              value={valor}
              inputMode="decimal"
              placeholder={tipo === "porcentagem" ? "Ex.: 10" : "Ex.: 5,00"}
              disabled={semLiberar || salvando}
              onChange={(e) => setValor(e.target.value)}
            />
          </label>
          <label className="editar-loja-campo">
            <span>Pedido mínimo (R$, opcional)</span>
            <input
              value={minimo}
              inputMode="decimal"
              placeholder="Ex.: 30,00"
              disabled={semLiberar || salvando}
              onChange={(e) => setMinimo(e.target.value)}
            />
          </label>
          <label className="editar-loja-campo">
            <span>Limite de usos (opcional)</span>
            <input
              value={limite}
              inputMode="numeric"
              placeholder="Vazio = sem limite"
              disabled={semLiberar || salvando}
              onChange={(e) => setLimite(e.target.value)}
            />
          </label>
        </div>
        <button
          type="submit"
          className="botao botao-principal"
          disabled={semLiberar || salvando}
        >
          {salvando ? "Criando…" : "Criar cupom"}
        </button>
      </form>

      <h2 className="loja-admin-form-titulo loja-admin-lista-titulo">
        Cupons cadastrados
      </h2>
      {carregando && cupons.length === 0 ? (
        <p className="loja-admin-ajuda">Carregando os cupons…</p>
      ) : cupons.length === 0 ? (
        <p className="loja-admin-ajuda">
          {semLiberar
            ? "Nenhum cupom para mostrar por enquanto."
            : "Nenhum cupom ainda. Crie o primeiro no formulário acima."}
        </p>
      ) : (
        <div className="loja-admin-lista">
          {cupons.map((cupom) => (
            <article key={cupom.id} className="loja-admin-cartao">
              <header className="loja-admin-cartao-topo">
                <strong>{cupom.codigo}</strong>
                <span className={`loja-admin-selo ${cupom.ativo ? "selo-aprovado" : "selo-cancelado"}`}>
                  {cupom.ativo ? "Valendo" : "Pausado"}
                </span>
              </header>
              <p className="loja-admin-meta">
                {rotuloDesconto(cupom)}
                {cupom.minimo > 0
                  ? ` · em pedidos a partir de ${formatarPreco(cupom.minimo)}`
                  : " · sem pedido mínimo"}
              </p>
              <p className="loja-admin-meta">
                Usado {cupom.usos} {cupom.usos === 1 ? "vez" : "vezes"}
                {cupom.limiteUsos !== null
                  ? ` de ${cupom.limiteUsos} permitidas`
                  : " · sem limite de usos"}
              </p>

              {editandoId === cupom.id ? (
                <div className="loja-admin-form-grade">
                  <label className="editar-loja-campo">
                    <span>{cupom.tipo === "porcentagem" ? "Valor (%)" : "Valor (R$)"}</span>
                    <input
                      value={edicao.valor}
                      inputMode="decimal"
                      disabled={salvando}
                      onChange={(e) => setEdicao({ ...edicao, valor: e.target.value })}
                    />
                  </label>
                  <label className="editar-loja-campo">
                    <span>Pedido mínimo (R$)</span>
                    <input
                      value={edicao.minimo}
                      inputMode="decimal"
                      disabled={salvando}
                      onChange={(e) => setEdicao({ ...edicao, minimo: e.target.value })}
                    />
                  </label>
                  <label className="editar-loja-campo">
                    <span>Limite de usos (vazio = sem limite)</span>
                    <input
                      value={edicao.limite}
                      inputMode="numeric"
                      disabled={salvando}
                      onChange={(e) => setEdicao({ ...edicao, limite: e.target.value })}
                    />
                  </label>
                </div>
              ) : null}

              <div className="loja-admin-acoes">
                {editandoId === cupom.id ? (
                  <>
                    <button
                      type="button"
                      className="botao botao-secundario"
                      disabled={salvando}
                      onClick={() => setEditandoId(null)}
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      className="botao botao-principal"
                      disabled={salvando}
                      onClick={() => void salvarEdicao(cupom)}
                    >
                      {salvando ? "Salvando…" : "Salvar cupom"}
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      className="botao botao-secundario"
                      disabled={salvando || semLiberar}
                      onClick={() => abrirEdicao(cupom)}
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      className="botao botao-principal"
                      disabled={salvando || semLiberar}
                      onClick={() => void alternarAtivo(cupom)}
                    >
                      {cupom.ativo ? "Pausar cupom" : "Reativar cupom"}
                    </button>
                  </>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
