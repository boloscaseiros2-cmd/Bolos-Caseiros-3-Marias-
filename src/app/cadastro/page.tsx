"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { criarClienteNavegador } from "@/lib/supabase/client";
import { validarCelularBR } from "@/lib/telefone";

const mascara = (v: string) =>
  v.replace(/\D/g, "").slice(0, 11).replace(/^(\d{2})(\d)/, "($1) $2").replace(/(\d{5})(\d)/, "$1-$2");

// Cadastro com e-mail OU telefone, nome de usuário único e código de
// verificação (o e-mail sai pelo Brevo via SMTP do Supabase Auth).
export default function Cadastro() {
  const router = useRouter();
  const [modo, setModo] = useState<"email" | "telefone">("email");
  const [nome, setNome] = useState("");
  const [usuario, setUsuario] = useState("");
  const [fone, setFone] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [codigo, setCodigo] = useState("");
  const [etapa, setEtapa] = useState<"dados" | "codigo">("dados");
  const [erro, setErro] = useState("");
  const [ok, setOk] = useState("");
  const [enviando, setEnviando] = useState(false);

  const celular = validarCelularBR(fone);
  const telefoneE164 = celular.ok ? celular.e164 : "";

  async function enviar(e: React.FormEvent) {
    e.preventDefault(); setErro(""); setOk("");
    if (nome.trim().split(/\s+/).length < 2) return setErro("Informe nome e sobrenome.");
    if (!/^[a-zA-Z0-9._]{3,20}$/.test(usuario.trim()))
      return setErro("Nome de usuário: 3 a 20 letras, números, ponto ou underline, sem espaços.");
    if (modo === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setErro("Informe um e-mail válido.");
    if (modo === "telefone" && !celular.ok) return setErro(celular.erro);
    if (senha.length < 6) return setErro("A senha deve ter ao menos 6 caracteres.");
    const sb = criarClienteNavegador();
    if (!sb) return setErro("Não foi possível concluir o cadastro agora. Tente novamente em instantes.");
    setEnviando(true);
    try {
      const { data: disponivel, error: erroDisp } = await sb.rpc("usuario_disponivel", { p_usuario: usuario.trim() });
      if (erroDisp) { setErro("Não foi possível concluir o cadastro. Tente novamente em instantes."); return; }
      if (disponivel === false) { setErro("Esse nome de usuário já está em uso. Escolha outro."); return; }
      const dados = { nome: nome.trim(), usuario: usuario.trim(), telefone: celular.ok ? celular.nacional : fone.replace(/\D/g, "") };
      const { data, error } = modo === "email"
        ? await sb.auth.signUp({ email, password: senha, options: { data: dados, emailRedirectTo: `${window.location.origin}/conta` } })
        : await sb.auth.signUp({ phone: telefoneE164, password: senha, options: { data: dados } });
      if (error) {
        const m = error.message || "";
        setErro(/already|registered|exists/i.test(m)
          ? "Já existe conta com esse e-mail/telefone. Tente entrar."
          : /password/i.test(m)
            ? "Senha recusada: use ao menos 6 caracteres, com letras e números."
            : /rate|too many/i.test(m)
              ? "Muitas tentativas seguidas. Espere alguns minutos e tente de novo."
              : /database|trigger|saving new user/i.test(m)
                ? "Não foi possível concluir o cadastro. Tente outro nome de usuário ou tente novamente em instantes."
                : "Não foi possível concluir o cadastro. Confira os dados e tente novamente.");
        return;
      }
      if (data.session) { router.push("/conta"); return; }
      setEtapa("codigo");
      setOk(modo === "email"
        ? "Enviamos um código de verificação para o seu e-mail. Digite abaixo para confirmar a conta."
        : "Enviamos um código de verificação para o seu telefone. Digite abaixo para confirmar a conta.");
    } catch {
      setErro("Sem conexão. Tente novamente.");
    } finally { setEnviando(false); }
  }

  async function confirmar(e: React.FormEvent) {
    e.preventDefault(); setErro("");
    if (codigo.trim().length < 4) return setErro("Digite o código recebido no e-mail.");
    const sb = criarClienteNavegador();
    if (!sb) return setErro("Não foi possível confirmar agora. Tente novamente.");
    setEnviando(true);
    const { error } = modo === "email"
      ? await sb.auth.verifyOtp({ email, token: codigo.trim(), type: "signup" })
      : await sb.auth.verifyOtp({ phone: telefoneE164, token: codigo.trim(), type: "sms" });
    setEnviando(false);
    if (error) { setErro("Código inválido ou expirado. Confira e tente de novo."); return; }
    router.push("/conta");
  }

  async function reenviar() {
    const sb = criarClienteNavegador();
    if (!sb) return;
    setErro(""); setOk("");
    const { error } = modo === "email"
      ? await sb.auth.resend({ type: "signup", email })
      : await sb.auth.resend({ type: "sms", phone: telefoneE164 });
    if (error) setErro("Não foi possível reenviar agora. Aguarde um pouco.");
    else setOk("Código reenviado.");
  }

  if (etapa === "codigo") {
    return (
      <>
        <h1 className="titulo-pagina">Confirmar cadastro</h1>
        <form className="form" onSubmit={confirmar} noValidate>
          <div className="campo-grupo">
            <label className="rotulo" htmlFor="codigo">Código de verificação</label>
            <input id="codigo" className="campo" inputMode="numeric" autoComplete="one-time-code"
              maxLength={10} value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ""))} required />
          </div>
          {erro ? <p className="erro" role="alert">{erro}</p> : null}
          {ok ? <p className="alerta alerta-info" role="status">{ok}</p> : null}
          <button type="submit" className="botao botao-principal" disabled={enviando}>
            {enviando ? "Confirmando…" : "Confirmar código"}
          </button>
          <button type="button" className="botao botao-limpar" onClick={reenviar}>Reenviar código</button>
        </form>
      </>
    );
  }

  return (
    <>
      <h1 className="titulo-pagina">Criar cadastro</h1>
      <form className="form" onSubmit={enviar} noValidate>
        <div className="campo-grupo">
          <span className="rotulo">Cadastrar com</span>
          <div className="acoes-carrinho" role="radiogroup" aria-label="Cadastrar com">
            <button type="button" role="radio" aria-checked={modo === "email"}
              className={modo === "email" ? "botao botao-principal" : "botao botao-secundario"}
              onClick={() => setModo("email")}>E-mail</button>
            <button type="button" role="radio" aria-checked={modo === "telefone"}
              className={modo === "telefone" ? "botao botao-principal" : "botao botao-secundario"}
              onClick={() => setModo("telefone")}>Telefone</button>
          </div>
        </div>
        <div className="campo-grupo">
          <label className="rotulo" htmlFor="nome">👤 Nome completo</label>
          <input id="nome" className="campo" autoComplete="name" value={nome} onChange={(e) => setNome(e.target.value)} required />
        </div>
        <div className="campo-grupo">
          <label className="rotulo" htmlFor="usuario">Nome de usuário (único)</label>
          <input id="usuario" className="campo" autoComplete="username" value={usuario}
            onChange={(e) => setUsuario(e.target.value.replace(/\s/g, ""))} placeholder="Ex.: usuario.exemplo" required />
          <p className="ajuda">Ninguém mais pode usar o mesmo nome de usuário.</p>
        </div>
        {modo === "email" ? (
          <div className="campo-grupo">
            <label className="rotulo" htmlFor="email">✉️ E-mail</label>
            <input id="email" className="campo" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
        ) : (
          <div className="campo-grupo">
            <label className="rotulo" htmlFor="fone">📱 Celular ou WhatsApp</label>
            <input id="fone" className="campo" type="tel" autoComplete="tel-national" value={fone}
              onChange={(e) => setFone(mascara(e.target.value))} placeholder="(00) 99999-9999" required />
            <p className="ajuda">Só celular do Brasil: DDD válido + 9 dígitos começando com 9. O código de verificação confirma se o número é seu.</p>
          </div>
        )}
        <div className="campo-grupo">
          <label className="rotulo" htmlFor="senha">🔒 Senha (mínimo 6 caracteres)</label>
          <input id="senha" className="campo" type="password" autoComplete="new-password" value={senha} onChange={(e) => setSenha(e.target.value)} required />
        </div>
        <p className="ajuda">Você recebe um código de verificação para confirmar a conta.</p>
        {erro ? <p className="erro" role="alert">{erro}</p> : null}
        {ok ? <p className="alerta alerta-info" role="status">{ok}</p> : null}
        <button type="submit" className="botao botao-principal" disabled={enviando}>
          {enviando ? "Enviando…" : "Criar cadastro"}
        </button>
      </form>
      <div className="acoes-carrinho">
        <Link href="/login" className="botao botao-secundario">Já tenho cadastro</Link>
      </div>
    </>
  );
}
