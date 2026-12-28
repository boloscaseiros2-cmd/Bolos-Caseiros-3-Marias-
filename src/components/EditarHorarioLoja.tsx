"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { buscarConta } from "@/lib/conta";
import { EVENTO_CONFIG_LOJA } from "@/lib/loja";

// Edição inline da loja (fase A): botão "Editar" discreto na faixa
// do cabeçalho, visível SOMENTE para a dona logada como admin
// (telefone em ADMIN_TELEFONES, conferido no servidor). Abre uma
// folha no design da loja para mudar abertura, fechamento, dias,
// modo (automático/aberta/fechada) e o recado de loja fechada, sem
// painel e sem sair da loja. Quem não é admin não vê botão nenhum.
// Salvar/confirmação/erro acontecem na própria folha; ao salvar, o
// status da faixa e do hero atualiza sem recarregar (evento).

type Modo = "automatico" | "aberta" | "fechada";

const DIAS: { valor: number; rotulo: string }[] = [
  { valor: 1, rotulo: "Seg" },
  { valor: 2, rotulo: "Ter" },
  { valor: 3, rotulo: "Qua" },
  { valor: 4, rotulo: "Qui" },
  { valor: 5, rotulo: "Sex" },
  { valor: 6, rotulo: "Sáb" },
  { valor: 0, rotulo: "Dom" },
];

const MODOS: { valor: Modo; rotulo: string; ajuda: string }[] = [
  {
    valor: "automatico",
    rotulo: "Automático",
    ajuda: "Abre e fecha sozinha pelo horário e dias marcados.",
  },
  {
    valor: "aberta",
    rotulo: "Forçar aberta",
    ajuda: "Fica aberta mesmo fora do horário, até você mudar.",
  },
  {
    valor: "fechada",
    rotulo: "Forçar fechada",
    ajuda: "Fica fechada mesmo no horário, até você mudar.",
  },
];

export function EditarHorarioLoja() {
  const [admin, setAdmin] = useState(false);
  const [abertaFolha, setAbertaFolha] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [liberado, setLiberado] = useState<boolean | null>(null);
  const [abertura, setAbertura] = useState("");
  const [fechamento, setFechamento] = useState("");
  const [dias, setDias] = useState<number[]>([]);
  const [modo, setModo] = useState<Modo>("automatico");
  const [recado, setRecado] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const [salvo, setSalvo] = useState(false);
  const primeiroCampo = useRef<HTMLInputElement>(null);

  const conferirAdmin = useCallback(() => {
    void buscarConta().then((c) => setAdmin(c?.admin === true));
  }, []);

  useEffect(() => {
    conferirAdmin();
    window.addEventListener("conta-mudou", conferirAdmin);
    return () => window.removeEventListener("conta-mudou", conferirAdmin);
  }, [conferirAdmin]);

  useEffect(() => {
    if (!abertaFolha) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAbertaFolha(false);
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [abertaFolha]);

  async function abrirFolha() {
    setErro("");
    setSalvo(false);
    setLiberado(null);
    setCarregando(true);
    setAbertaFolha(true);
    try {
      const r = await fetch("/api/admin/loja", { cache: "no-store" });
      const d = await r.json().catch(() => null);
      if (!r.ok || !d?.config) {
        setErro(d?.erro ?? "Não foi possível abrir a edição agora. Tente de novo.");
        return;
      }
      setLiberado(d.liberado === true);
      setAbertura(String(d.config.abertura ?? ""));
      setFechamento(String(d.config.fechamento ?? ""));
      setDias(
        Array.isArray(d.config.diasSemana)
          ? d.config.diasSemana.filter(
              (x: unknown): x is number => typeof x === "number"
            )
          : []
      );
      setModo(
        d.config.modo === "aberta" || d.config.modo === "fechada"
          ? d.config.modo
          : "automatico"
      );
      setRecado(String(d.config.mensagemFechada ?? ""));
      window.setTimeout(() => primeiroCampo.current?.focus(), 60);
    } catch {
      setErro("Sem conexão. Confira sua internet e tente novamente.");
    } finally {
      setCarregando(false);
    }
  }

  function alternarDia(valor: number) {
    setDias((atual) =>
      atual.includes(valor)
        ? atual.filter((d) => d !== valor)
        : [...atual, valor].sort((a, b) => a - b)
    );
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    setSalvo(false);
    if (!abertura || !fechamento) {
      setErro("Informe o horário de abertura e o de fechamento.");
      return;
    }
    if (abertura === fechamento) {
      setErro("O horário de abertura e o de fechamento não podem ser iguais.");
      return;
    }
    if (modo === "automatico" && dias.length === 0) {
      setErro("No modo automático, marque pelo menos um dia em que a loja abre.");
      return;
    }
    setSalvando(true);
    try {
      const r = await fetch("/api/admin/loja", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          abertura,
          fechamento,
          diasSemana: dias,
          modo,
          mensagemFechada: recado.trim(),
        }),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok || !d?.ok) {
        setErro(d?.erro ?? "Não foi possível salvar agora. Tente novamente.");
        return;
      }
      setSalvo(true);
      window.dispatchEvent(new Event(EVENTO_CONFIG_LOJA));
      window.setTimeout(() => setAbertaFolha(false), 1400);
    } catch {
      setErro("Sem conexão. Confira sua internet e tente novamente.");
    } finally {
      setSalvando(false);
    }
  }

  if (!admin) return null;

  return (
    <>
      <button
        type="button"
        className="editar-loja-botao"
        onClick={abrirFolha}
        aria-haspopup="dialog"
      >
        Editar
      </button>
      {abertaFolha && (
        <div
          className="editar-loja-fundo"
          role="dialog"
          aria-modal="true"
          aria-label="Editar horário e status da loja"
          onClick={() => setAbertaFolha(false)}
        >
          <form
            className="editar-loja-folha"
            onClick={(e) => e.stopPropagation()}
            onSubmit={salvar}
            noValidate
          >
            <h2 className="editar-loja-titulo">Horário da loja</h2>
            {carregando ? (
              <p className="editar-loja-ajuda">Carregando o horário atual…</p>
            ) : (
              <>
                {liberado === false && (
                  <p className="editar-loja-aviso" role="status">
                    A edição ainda não está liberada nesta loja. O horário
                    abaixo é o que vale hoje; assim que liberar, salvar aqui
                    passa a funcionar.
                  </p>
                )}
                <div className="editar-loja-horas">
                  <label className="editar-loja-campo">
                    <span>Abre às</span>
                    <input
                      ref={primeiroCampo}
                      type="time"
                      value={abertura}
                      onChange={(e) => setAbertura(e.target.value)}
                      required
                    />
                  </label>
                  <label className="editar-loja-campo">
                    <span>Fecha às</span>
                    <input
                      type="time"
                      value={fechamento}
                      onChange={(e) => setFechamento(e.target.value)}
                      required
                    />
                  </label>
                </div>
                <fieldset className="editar-loja-grupo">
                  <legend>Dias em que abre</legend>
                  <div className="editar-loja-dias">
                    {DIAS.map((d) => (
                      <label
                        key={d.valor}
                        className={`editar-loja-dia${dias.includes(d.valor) ? " marcado" : ""}`}
                      >
                        <input
                          type="checkbox"
                          checked={dias.includes(d.valor)}
                          onChange={() => alternarDia(d.valor)}
                        />
                        {d.rotulo}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <fieldset className="editar-loja-grupo">
                  <legend>Como a loja fica</legend>
                  {MODOS.map((m) => (
                    <label
                      key={m.valor}
                      className={`editar-loja-modo${modo === m.valor ? " marcado" : ""}`}
                    >
                      <input
                        type="radio"
                        name="modo-loja"
                        checked={modo === m.valor}
                        onChange={() => setModo(m.valor)}
                      />
                      <span>
                        <strong>{m.rotulo}</strong>
                        <small>{m.ajuda}</small>
                      </span>
                    </label>
                  ))}
                </fieldset>
                <label className="editar-loja-campo">
                  <span>Recado quando estiver fechada (opcional)</span>
                  <textarea
                    value={recado}
                    maxLength={200}
                    rows={2}
                    onChange={(e) => setRecado(e.target.value)}
                    placeholder="Ex.: Voltamos na segunda com bolo fresquinho."
                  />
                  <small className="editar-loja-contador">
                    {recado.trim().length}/200
                  </small>
                </label>
              </>
            )}
            {erro && (
              <p className="editar-loja-erro" role="alert">{erro}</p>
            )}
            {salvo && (
              <p className="editar-loja-salvo" role="status">
                Horário salvo. A loja já está mostrando o novo status.
              </p>
            )}
            <div className="editar-loja-botoes">
              <button
                type="button"
                className="botao botao-secundario"
                onClick={() => setAbertaFolha(false)}
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="botao botao-principal"
                disabled={carregando || salvando || liberado === false}
              >
                {salvando ? "Salvando…" : "Salvar"}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
