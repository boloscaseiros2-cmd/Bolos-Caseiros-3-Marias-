"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { validarCelularBR, mascaraCelularBR } from "@/lib/telefone";
import { limparCacheConta } from "@/lib/conta";

// Cadastro simples, do jeito que o Gustavo pediu: só nome, telefone
// e senha. Sem e-mail, sem SMS, sem código de verificação. O número
// é conferido no formato brasileiro (DDD válido + celular de 9
// dígitos começando com 9), com máscara automática ao digitar.
// Conta é opcional: dá para pedir pelo WhatsApp sem cadastro.
export default function Cadastro() {
  const router = useRouter();
  const [nome, setNome] = useState("");
  const [fone, setFone] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [aceite, setAceite] = useState(false);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    if (nome.trim().length < 2) return setErro("Informe seu nome.");
    const celular = validarCelularBR(fone);
    if (!celular.ok) return setErro(celular.erro);
    if (senha.length < 6) return setErro("A senha deve ter ao menos 6 caracteres.");
    if (!aceite) return setErro("Para criar a conta, confirme que leu os Termos de uso e a Política de privacidade.");
    setEnviando(true);
    try {
      const r = await fetch("/api/conta/cadastro", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ nome: nome.trim(), telefone: fone, senha, aceite }),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok || !d?.ok) {
        setErro(d?.erro ?? "Não foi possível criar sua conta agora. Tente novamente em instantes.");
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
      <h1 className="titulo-pagina">Criar cadastro</h1>
      <p className="ajuda">
        Só nome, telefone e senha — sem código de verificação. O cadastro
        é opcional: você também pode pedir pelo WhatsApp sem conta.
      </p>
      <form className="form" onSubmit={enviar} noValidate>
        <div className="campo-grupo">
          <label className="rotulo" htmlFor="nome">Seu nome</label>
          <input id="nome" className="campo" autoComplete="name" maxLength={120} value={nome}
            onChange={(e) => setNome(e.target.value)} placeholder="Como a loja pode te chamar" required />
        </div>
        <div className="campo-grupo">
          <label className="rotulo" htmlFor="fone">Seu celular com DDD</label>
          <input id="fone" className="campo" type="tel" inputMode="tel"
            autoComplete="tel-national" value={fone}
            onChange={(e) => setFone(mascaraCelularBR(e.target.value))}
            placeholder="(11) 98765-4321" required />
          <p className="ajuda">Celular do Brasil: DDD válido + 9 dígitos começando com 9. É esse número que você usa para entrar depois.</p>
        </div>
        <div className="campo-grupo">
          <label className="rotulo" htmlFor="senha">Senha (mínimo 6 caracteres)</label>
          <input id="senha" className="campo" type="password" autoComplete="new-password"
            value={senha} maxLength={72} onChange={(e) => setSenha(e.target.value)} required />
        </div>
        <label className="opcao aceite-termos">
          <input type="checkbox" checked={aceite}
            onChange={(e) => setAceite(e.target.checked)} required />
          <span>
            Li e aceito os <Link href="/termos">Termos de uso</Link> e a{" "}
            <Link href="/privacidade">Política de privacidade</Link>.
          </span>
        </label>
        {erro ? <p className="erro" role="alert">{erro}</p> : null}
        <button type="submit" className="botao botao-principal" disabled={enviando}>
          {enviando ? "Criando…" : "Criar cadastro"}
        </button>
      </form>
      <div className="acoes-carrinho">
        <Link href="/login" className="botao botao-secundario">Já tenho cadastro</Link>
        <Link href="/" className="botao botao-limpar">Ver o cardápio sem cadastro</Link>
      </div>
    </>
  );
}
