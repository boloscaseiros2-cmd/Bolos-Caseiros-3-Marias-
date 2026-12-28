"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { validarCelularBR, mascaraCelularBR } from "@/lib/telefone";
import { limparCacheConta } from "@/lib/conta";

// Entrar: só telefone + senha (sem e-mail, sem SMS, sem código).
export default function Login() {
  const router = useRouter();
  const [fone, setFone] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErro("");
    const celular = validarCelularBR(fone);
    if (!celular.ok) return setErro(celular.erro);
    if (!senha) return setErro("Informe sua senha.");
    setEnviando(true);
    try {
      const r = await fetch("/api/conta/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ telefone: fone, senha }),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok || !d?.ok) {
        setErro(d?.erro ?? "Não foi possível entrar agora. Tente novamente em instantes.");
        return;
      }
      limparCacheConta();
      router.push("/conta");
    } catch {
      setErro("Sem conexão. Confira sua internet e tente novamente.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <>
      <h1 className="titulo-pagina">Entrar</h1>
      <form className="form" onSubmit={enviar} noValidate>
        <div className="campo-grupo">
          <label className="rotulo" htmlFor="fone">Seu celular com DDD</label>
          <input id="fone" className="campo" type="tel" inputMode="tel"
            autoComplete="tel-national" value={fone}
            onChange={(e) => setFone(mascaraCelularBR(e.target.value))}
            placeholder="(11) 98765-4321" required />
        </div>
        <div className="campo-grupo">
          <label className="rotulo" htmlFor="senha">Senha</label>
          <input id="senha" className="campo" type="password" value={senha}
            onChange={(e) => setSenha(e.target.value)} autoComplete="current-password" required />
        </div>
        {erro ? <p className="erro" role="alert">{erro}</p> : null}
        <button type="submit" className="botao botao-principal" disabled={enviando}>
          {enviando ? "Entrando…" : "Entrar"}
        </button>
      </form>
      <div className="acoes-carrinho">
        <Link href="/cadastro" className="botao botao-secundario">Não tenho cadastro</Link>
        <Link href="/recuperar" className="botao botao-limpar">Esqueci minha senha</Link>
      </div>
    </>
  );
}
