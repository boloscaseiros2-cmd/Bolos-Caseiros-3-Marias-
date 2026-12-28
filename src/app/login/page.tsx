"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { criarClienteNavegador } from "@/lib/supabase/client";
import { validarCelularBR } from "@/lib/telefone";

export default function Login() {
  const router = useRouter();
  const [identificador, setIdentificador] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErro("");
    const sb = criarClienteNavegador();
    if (!sb) {
      setErro("Não foi possível entrar agora. Tente novamente em instantes.");
      return;
    }
    const ehEmail = identificador.includes("@");
    if (ehEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identificador.trim())) {
      setErro("Informe um e-mail válido.");
      return;
    }
    const celular = ehEmail ? null : validarCelularBR(identificador);
    if (celular && !celular.ok) {
      setErro(celular.erro);
      return;
    }
    if (senha.length < 6) {
      setErro("A senha deve ter ao menos 6 caracteres.");
      return;
    }
    setEnviando(true);
    const { error } = ehEmail
      ? await sb.auth.signInWithPassword({ email: identificador.trim(), password: senha })
      : await sb.auth.signInWithPassword({ phone: celular && celular.ok ? celular.e164 : "", password: senha });
    setEnviando(false);
    if (error) {
      setErro("Não foi possível entrar: verifique e-mail/telefone e senha.");
      return;
    }
    router.push("/conta");
  }

  return (
    <>
      <h1 className="titulo-pagina">Entrar</h1>
      <form className="form" onSubmit={enviar} noValidate>
        <div className="campo-grupo">
          <label className="rotulo" htmlFor="email">E-mail ou telefone</label>
          <input id="email" className="campo" type="text" value={identificador}
            onChange={(e) => setIdentificador(e.target.value)} autoComplete="username" placeholder="seu@email.com ou (00) 99999-9999" required />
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
