"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { criarClienteNavegador } from "@/lib/supabase/client";

// Recuperação de senha por código enviado ao e-mail (Brevo via SMTP do Supabase).
export default function Recuperar() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [codigo, setCodigo] = useState("");
  const [novaSenha, setNovaSenha] = useState("");
  const [etapa, setEtapa] = useState<"email" | "codigo">("email");
  const [erro, setErro] = useState("");
  const [ok, setOk] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function pedirCodigo(e: React.FormEvent) {
    e.preventDefault(); setErro(""); setOk("");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setErro("Informe um e-mail válido.");
    const sb = criarClienteNavegador();
    if (!sb) return setErro("Não foi possível enviar agora. Tente novamente em instantes.");
    setEnviando(true);
    await sb.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/recuperar` });
    setEnviando(false);
    setEtapa("codigo");
    setOk("Se esse e-mail tiver conta, enviamos um código de recuperação para ele.");
  }

  async function trocarSenha(e: React.FormEvent) {
    e.preventDefault(); setErro("");
    if (codigo.trim().length < 4) return setErro("Digite o código recebido no e-mail.");
    if (novaSenha.length < 6) return setErro("A nova senha deve ter ao menos 6 caracteres.");
    const sb = criarClienteNavegador();
    if (!sb) return setErro("Não foi possível trocar a senha agora. Tente novamente.");
    setEnviando(true);
    const { error: erroCodigo } = await sb.auth.verifyOtp({ email, token: codigo.trim(), type: "recovery" });
    if (erroCodigo) { setEnviando(false); setErro("Código inválido ou expirado. Confira e tente de novo."); return; }
    const { error } = await sb.auth.updateUser({ password: novaSenha });
    setEnviando(false);
    if (error) { setErro("Não foi possível trocar a senha. Tente novamente."); return; }
    router.push("/conta");
  }

  return (
    <>
      <h1 className="titulo-pagina">Esqueci minha senha</h1>
      {etapa === "email" ? (
        <form className="form" onSubmit={pedirCodigo} noValidate>
          <div className="campo-grupo">
            <label className="rotulo" htmlFor="email">E-mail da conta</label>
            <input id="email" className="campo" type="email" autoComplete="email" value={email}
              onChange={(e) => setEmail(e.target.value)} required />
          </div>
          {erro ? <p className="erro" role="alert">{erro}</p> : null}
          <button type="submit" className="botao botao-principal" disabled={enviando}>
            {enviando ? "Enviando…" : "Enviar código"}
          </button>
        </form>
      ) : (
        <form className="form" onSubmit={trocarSenha} noValidate>
          <div className="campo-grupo">
            <label className="rotulo" htmlFor="codigo">Código recebido no e-mail</label>
            <input id="codigo" className="campo" inputMode="numeric" autoComplete="one-time-code" maxLength={10}
              value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ""))} required />
          </div>
          <div className="campo-grupo">
            <label className="rotulo" htmlFor="nova-senha">Nova senha (mínimo 6 caracteres)</label>
            <input id="nova-senha" className="campo" type="password" autoComplete="new-password" value={novaSenha}
              onChange={(e) => setNovaSenha(e.target.value)} required />
          </div>
          {erro ? <p className="erro" role="alert">{erro}</p> : null}
          {ok ? <p className="alerta alerta-info" role="status">{ok}</p> : null}
          <button type="submit" className="botao botao-principal" disabled={enviando}>
            {enviando ? "Trocando…" : "Trocar senha e entrar"}
          </button>
        </form>
      )}
      <div className="acoes-carrinho">
        <Link href="/login" className="botao botao-secundario">Voltar para entrar</Link>
      </div>
    </>
  );
}
