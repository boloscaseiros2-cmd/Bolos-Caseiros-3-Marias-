"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { formatarPreco } from "@/data/catalogo";
import { horarioTextoLoja } from "@/config/loja";
import { linkPedido } from "@/lib/site";
import { useCarrinho, substituirItens } from "@/components/Carrinho";
import { guardarUltimoPedido } from "@/lib/repetir";
import { revalidarItens } from "@/lib/preco";
import {
  MODOS_ENTREGA, PIX, PIX_CONFIGURADO, LIMITE_OBSERVACAO,
  LIMITE_RUA, LIMITE_NUMERO, LIMITE_REFERENCIA,
  BAIRROS, CIDADE_PADRAO, taxaDoModo, formatarMoeda, MINIMO_PEDIDO,
} from "@/lib/entrega";
import { Comprovante } from "@/components/Comprovante";
import { AvisoAbertura } from "@/components/AvisoAbertura";
import { criarClienteNavegador } from "@/lib/supabase/client";
import { useLoja, buscarStatusLoja } from "@/lib/loja";
import type { CupomAplicado } from "@/lib/cupons";
import {
  listarEnderecosSalvos, adicionarEndereco, editarEndereco, formatarEndereco,
  type EnderecoSalvo, type CamposEndereco,
} from "@/lib/enderecos";


// Endereço lembrado SEM login, do jeito seguro: fica só neste aparelho
// (localStorage), ligado ao número do cliente. Nunca buscamos endereço
// no servidor só pelo número digitado — qualquer pessoa poderia digitar
// o número de outra e ver onde ela mora. Na tela ele aparece mascarado.
const CHAVE_APARELHO = "cardapio-enderecos-aparelho";
const CHAVE_TOKEN = "cardapio-aparelho-token";
function digitosNumero(v: string): string {
  const d = v.replace(/\D/g, "");
  return d.startsWith("55") && d.length > 11 ? d.slice(2) : d;
}
// Token aleatório do aparelho (sem cadastro, sem IP, sem fingerprint):
// nasce uma vez, fica no localStorage e liga nome + número + endereço
// lembrados aqui. Nada disso vai para servidor só pelo número digitado.
function tokenAparelho(): string {
  try {
    let t = localStorage.getItem(CHAVE_TOKEN);
    if (!t) {
      t = typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : Math.random().toString(36).slice(2) + Date.now().toString(36);
      localStorage.setItem(CHAVE_TOKEN, t);
    }
    return t;
  } catch { return ""; }
}
type PerfilAparelho = { nome: string; enderecos: CamposEndereco[] };
function lerPerfis(): Record<string, PerfilAparelho> {
  try {
    const bruto = JSON.parse(localStorage.getItem(CHAVE_APARELHO) ?? "{}") as Record<string, unknown>;
    const perfis: Record<string, PerfilAparelho> = {};
    for (const [numero, valor] of Object.entries(bruto)) {
      if (Array.isArray(valor)) perfis[numero] = { nome: "", enderecos: valor as CamposEndereco[] };
      else if (valor && typeof valor === "object") {
        const v = valor as Partial<PerfilAparelho>;
        perfis[numero] = { nome: String(v.nome ?? ""), enderecos: Array.isArray(v.enderecos) ? v.enderecos : [] };
      }
    }
    return perfis;
  } catch { return {}; }
}
function lerDoAparelho(numero: string): PerfilAparelho {
  tokenAparelho();
  const perfil = lerPerfis()[digitosNumero(numero)];
  return {
    nome: perfil?.nome ?? "",
    enderecos: (perfil?.enderecos ?? []).filter((e) => e && e.rua && e.numero),
  };
}
function salvarNoAparelho(numero: string, nomeCliente: string, campos: CamposEndereco) {
  try {
    tokenAparelho();
    const perfis = lerPerfis();
    const chave = digitosNumero(numero);
    const atual = perfis[chave] ?? { nome: "", enderecos: [] };
    perfis[chave] = {
      nome: nomeCliente.trim() || atual.nome,
      enderecos: [campos, ...atual.enderecos.filter((e) => formatarEndereco(e) !== formatarEndereco(campos))].slice(0, 5),
    };
    localStorage.setItem(CHAVE_APARELHO, JSON.stringify(perfis));
  } catch { /* aparelho sem armazenamento: segue sem lembrar */ }
}
// Edita um endereço lembrado neste aparelho, sem duplicar: troca a
// entrada antiga pela nova, só no localStorage deste aparelho.
function editarNoAparelho(numero: string, nomeCliente: string, textoAntigo: string, campos: CamposEndereco) {
  try {
    tokenAparelho();
    const perfis = lerPerfis();
    const chave = digitosNumero(numero);
    const atual = perfis[chave] ?? { nome: "", enderecos: [] };
    perfis[chave] = {
      nome: nomeCliente.trim() || atual.nome,
      enderecos: [campos, ...atual.enderecos.filter(
        (e) => formatarEndereco(e) !== textoAntigo && formatarEndereco(e) !== formatarEndereco(campos)
      )].slice(0, 5),
    };
    localStorage.setItem(CHAVE_APARELHO, JSON.stringify(perfis));
  } catch { /* aparelho sem armazenamento: segue sem lembrar */ }
}
function mascararEndereco(e: CamposEndereco): string {
  return `•••, nº ••• - ${e.bairro} - ${e.cidade}`;
}
function comoSalvoLocal(e: CamposEndereco, i: number): EnderecoSalvo {
  return { ...e, id: `aparelho-${i}-${formatarEndereco(e)}`, texto: formatarEndereco(e), origem: "pedido" };
}

export function PaginaCheckout() {
  const { itens, carregado, total, temPendente } = useCarrinho();
  const loja = useLoja();
  const [fechadaAgora, setFechadaAgora] = useState<{ mensagem: string } | null>(null);
  const fechada = (loja !== null && !loja.aberta) || fechadaAgora !== null;
  const mensagemFechada = fechadaAgora?.mensagem || loja?.mensagem || "";
  // Horário da config (src/config/loja.ts).
  const horarioTexto = loja?.horarioTexto ?? horarioTextoLoja;

  const [nome, setNome] = useState("");
  const [celular, setCelular] = useState("");
  // "balcao" | "novo-endereco" | "salvo:<id>" (endereço guardado na conta)
  const [modo, setModo] = useState<string>("balcao");
  const [logado, setLogado] = useState(false);
  const [usuarioId, setUsuarioId] = useState<string | null>(null);
  // Endereço salvo em edição (conta ou aparelho); null = adicionando.
  const [editando, setEditando] = useState<
    { tipo: "conta" | "aparelho"; id: string; rotulo: string; texto: string } | null
  >(null);
  const [enderecosSalvos, setEnderecosSalvos] = useState<EnderecoSalvo[]>([]);
  const [carregandoEnderecos, setCarregandoEnderecos] = useState(false);
  const modoTocadoRef = useRef(false);
  const [mostrarCampos, setMostrarCampos] = useState(false);
  const [enderecosAparelho, setEnderecosAparelho] = useState<EnderecoSalvo[]>([]);
  const [avisoEndereco, setAvisoEndereco] = useState("");
  // Aviso do formulário de endereço, mostrado JUNTO do botão Salvar
  // (antes só aparecia lá em cima, perto do celular, e parecia que o
  // botão não fazia nada).
  const [avisoSalvarEndereco, setAvisoSalvarEndereco] = useState("");
  const [salvandoEndereco, setSalvandoEndereco] = useState(false);
  const [cidade, setCidade] = useState(CIDADE_PADRAO);
  const [rua, setRua] = useState("");
  const [numero, setNumero] = useState("");
  const [complemento, setComplemento] = useState("");
  const [bairro, setBairro] = useState<string>(BAIRROS[0] ?? "");
  const [referencia, setReferencia] = useState("");
  const [cupom, setCupom] = useState("");
  const [cupomAplicado, setCupomAplicado] = useState<CupomAplicado | null>(null);
  const [cupomErro, setCupomErro] = useState("");
  const [aplicandoCupom, setAplicandoCupom] = useState(false);
  const [observacao, setObservacao] = useState("");
  // Pagamento é só Pix (sem cartão, dinheiro ou troco nesta loja).
  const [erros, setErros] = useState<string[]>([]);
  const [pixCopiado, setPixCopiado] = useState(false);
  const [comprovante, setComprovante] = useState<File | null>(null);
  const [enviado, setEnviado] = useState(false);
  const [avisoRegistro, setAvisoRegistro] = useState("");
  const enviandoRef = useRef(false);
  // Chave de idempotência do pedido: nasce na primeira tentativa, fica a
  // mesma em retry (clique de novo/rede caiu) e só troca depois do sucesso.
  const idempotenciaRef = useRef<string | null>(null);
  function chaveIdempotencia(): string {
    if (!idempotenciaRef.current) {
      idempotenciaRef.current = typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
            const r = Math.floor(Math.random() * 16);
            return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
          });
    }
    return idempotenciaRef.current;
  }

  // Pedido mínimo da loja em produtos (depois do cupom): abaixo
  // disso não finaliza, nem retirada nem Entrega por Uber.
  const descontoAtual = cupomAplicado ? Math.min(cupomAplicado.desconto, total) : 0;
  const valorProdutos = Math.round(Math.max(0, total - descontoAtual) * 100) / 100;
  const minimoBloqueado = valorProdutos < MINIMO_PEDIDO - 0.001;
  const faltaParaMinimo = Math.round((MINIMO_PEDIDO - valorProdutos) * 100) / 100;

  // Cliente logado: preenche nome/celular da conta e busca os endereços
  // salvos (só os dele). Visitante não busca nada e o checkout é o mesmo.
  useEffect(() => {
    const sb = criarClienteNavegador();
    if (!sb) return;
    let vivo = true;
    setCarregandoEnderecos(true);
    sb.auth.getUser().then(async ({ data }) => {
      if (!vivo) return;
      const usuario = data.user;
      if (!usuario) { setCarregandoEnderecos(false); return; }
      setLogado(true);
      setUsuarioId(usuario.id);
      const meta = usuario.user_metadata ?? {};
      if (typeof meta.nome === "string" && meta.nome) setNome((n) => n || meta.nome);
      if (typeof meta.telefone === "string" && meta.telefone) {
        setCelular((c) => c || meta.telefone);
      }
      const lista = await listarEnderecosSalvos(sb, usuario.id);
      if (!vivo) return;
      setEnderecosSalvos(lista);
      setCarregandoEnderecos(false);
      // Já tem endereço guardado: o mais recente já vem escolhido.
      if (lista.length > 0 && !modoTocadoRef.current) {
        setModo(`salvo:${lista[0].id}`);
      }
    }).catch(() => { if (vivo) setCarregandoEnderecos(false); });
    return () => { vivo = false; };
  }, []);

  if (!carregado) return <p className="carregando" role="status">Carregando…</p>;

  if (fechada) {
    return (
      <>
        <h1 className="titulo-pagina">Finalizar pedido</h1>
        <div className="estado" role="status">
          <h2 className="estado-titulo">🔴 A loja está fechada no momento</h2>
          <p className="estado-texto">
            Não é possível concluir novos pedidos agora.
            {mensagemFechada ? ` ${mensagemFechada}` : ""} Nosso horário de
            funcionamento é <strong>{horarioTexto}</strong> — reabrimos nesse
            horário. Você pode continuar olhando o cardápio e seu pedido fica
            guardado no carrinho para finalizar quando abrirmos.
          </p>
          {itens.length > 0 ? (
            <AvisoAbertura itens={itens} nomeInicial={nome} celularInicial={celular} />
          ) : null}
          <div className="acoes-carrinho">
            <Link href="/" className="botao botao-principal">Ver o cardápio</Link>
            <Link href="/carrinho" className="botao botao-secundario">Voltar ao carrinho</Link>
          </div>
        </div>
      </>
    );
  }

  if (itens.length === 0) {
    return (
      <div className="estado" role="status">
        <h2 className="estado-titulo">Nada para finalizar</h2>
        <p className="estado-texto">Seu carrinho está vazio.</p>
        <Link href="/" className="botao botao-principal">Ver o cardápio</Link>
      </div>
    );
  }

  const modoEfetivo = modo;
  const todosSalvos = [...enderecosSalvos, ...enderecosAparelho.filter(
    (a) => !enderecosSalvos.some((e) => e.texto === a.texto))];
  const enderecoSelecionado = modoEfetivo.startsWith("salvo:")
    ? todosSalvos.find((e) => `salvo:${e.id}` === modoEfetivo) ?? null
    : null;
  const taxa = taxaDoModo(modoEfetivo === "balcao" ? "balcao" : "novo-endereco");
  const desconto = descontoAtual;
  const valorAPagar = valorProdutos + taxa;
  const detalhe = MODOS_ENTREGA.find((m) => m.valor === modoEfetivo) ?? MODOS_ENTREGA[0];

  const camposNovoEndereco: CamposEndereco = {
    rotulo: "", rua, numero, complemento, bairro, cidade, referencia,
  };
  const enderecoFinal =
    modoEfetivo === "novo-endereco"
      ? formatarEndereco(camposNovoEndereco)
      : enderecoSelecionado
        ? enderecoSelecionado.texto
        : detalhe.detalhe;

  // Só confere o cupom (não conta uso): quem consome um uso, de forma
  // atômica, é o servidor ao registrar o pedido em /api/pedido.
  async function conferirCupom(
    codigo: string
  ): Promise<(CupomAplicado & { atualizado?: boolean }) | { erro: string }> {
    const r = await fetch("/api/cupom", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({
        codigo,
        itens: itens.map((i) => ({ slug: i.slug, quantidade: i.quantidade, montagem: i.montagem })),
      }),
    }).catch(() => null);
    const d = r ? await r.json().catch(() => null) : null;
    if (!d || !d.valido) {
      return { erro: d?.erro ?? "Não foi possível conferir o cupom agora. Tente novamente em instantes." };
    }
    return {
      codigo: d.codigo, desconto: Number(d.desconto) || 0,
      tipo: d.tipo === "porcentagem" ? "porcentagem" : "reais",
      valor: Number(d.valor) || 0, atualizado: d.atualizado === true,
    };
  }

  async function aplicarCupom() {
    const codigo = cupom.trim();
    if (!codigo) { setCupomErro("Digite o código do cupom."); return; }
    setAplicandoCupom(true); setCupomErro("");
    const resultado = await conferirCupom(codigo);
    setAplicandoCupom(false);
    if ("erro" in resultado) { setCupomAplicado(null); setCupomErro(resultado.erro); return; }
    setCupomAplicado(resultado);
  }

  // Enter no número: carrega o endereço lembrado NESTE aparelho para
  // esse número (sem login, sem consultar servidor).
  function carregarDoAparelho() {
    if (digitosNumero(celular).length < 10) {
      setAvisoEndereco("Digite seu celular com DDD e aperte Enter para carregar seu endereço salvo neste aparelho.");
      return;
    }
    const perfil = lerDoAparelho(celular);
    if (perfil.nome) setNome((n) => n || perfil.nome);
    const lista = perfil.enderecos.map(comoSalvoLocal);
    setEnderecosAparelho(lista);
    if (lista.length > 0) {
      modoTocadoRef.current = true;
      setModo(`salvo:${lista[0].id}`);
      setMostrarCampos(false);
      setAvisoEndereco("Endereço lembrado neste aparelho para este número, já escolhido acima.");
    } else {
      setAvisoEndereco("Nenhum endereço lembrado neste aparelho para este número. Toque em Adicionar endereço.");
    }
  }

  // Botão Editar de um endereço salvo: abre os mesmos campos já
  // preenchidos. Salvar troca o endereço antigo, sem duplicar.
  function comecarEdicao(e: EnderecoSalvo) {
    setEditando({
      tipo: e.id.startsWith("aparelho-") ? "aparelho" : "conta",
      id: e.id, rotulo: e.rotulo, texto: e.texto,
    });
    setCidade(e.cidade || CIDADE_PADRAO);
    setRua(e.rua); setNumero(e.numero); setComplemento(e.complemento);
    setBairro(e.bairro || BAIRROS[0] || ""); setReferencia(e.referencia);
    modoTocadoRef.current = true;
    setModo("novo-endereco");
    setMostrarCampos(true);
    setAvisoEndereco("");
    setAvisoSalvarEndereco("");
  }

  function cancelarEdicao() {
    const anterior = editando;
    setEditando(null);
    setMostrarCampos(false);
    modoTocadoRef.current = true;
    setModo(anterior && todosSalvos.some((e) => e.id === anterior.id)
      ? `salvo:${anterior.id}` : "balcao");
  }

  async function salvarEnderecoDigitado() {
    // Todo retorno (erro ou salvo) aparece junto do botão Salvar, em
    // português simples: nunca silêncio nem mensagem técnica.
    const avisar = (msg: string) => {
      setAvisoSalvarEndereco(msg);
      setAvisoEndereco(msg);
    };
    setAvisoSalvarEndereco("");
    if (rua.trim().length < 3) { avisar("Informe a rua/logradouro para salvar o endereço."); return; }
    if (numero.trim().length < 1) { avisar("Informe o número da residência para salvar o endereço."); return; }
    setSalvandoEndereco(true);
    try {
      // Editando endereço da conta, ou logado salvando um novo: grava na
      // conta de verdade (só os próprios endereços, RLS do banco).
      if (editando?.tipo === "conta" || (!editando && logado && usuarioId)) {
        const sb = criarClienteNavegador();
        if (!sb || !usuarioId) { avisar("Entre na sua conta para salvar o endereço."); return; }
        const r = editando?.tipo === "conta"
          ? await editarEndereco(sb, usuarioId, editando.id, { ...camposNovoEndereco, rotulo: editando.rotulo })
          : await adicionarEndereco(sb, usuarioId, { ...camposNovoEndereco, rotulo: "" });
        if (!r.ok) { avisar(r.erro ?? "Não foi possível salvar o endereço agora. Tente de novo em instantes."); return; }
        const lista = await listarEnderecosSalvos(sb, usuarioId).catch(() => [] as EnderecoSalvo[]);
        setEnderecosSalvos(lista);
        const salvo = editando?.tipo === "conta"
          ? lista.find((e) => e.id === editando.id)
          : lista.find((e) => e.texto === formatarEndereco(camposNovoEndereco));
        const eraEdicao = editando !== null;
        setEditando(null);
        setMostrarCampos(false);
        modoTocadoRef.current = true;
        if (salvo) setModo(`salvo:${salvo.id}`);
        avisar(eraEdicao ? "Endereço atualizado na sua conta." : "Endereço salvo na sua conta e já escolhido para este pedido.");
        return;
      }
      if (digitosNumero(celular).length < 10) { avisar("Preencha seu celular acima, com DDD, para ligar o endereço ao seu número neste aparelho."); return; }
      if (editando?.tipo === "aparelho") {
        editarNoAparelho(celular, nome, editando.texto, camposNovoEndereco);
      } else {
        salvarNoAparelho(celular, nome, camposNovoEndereco);
      }
      const lista = lerDoAparelho(celular).enderecos.map(comoSalvoLocal);
      setEnderecosAparelho(lista);
      const eraEdicao = editando !== null;
      setEditando(null);
      modoTocadoRef.current = true;
      if (lista.length > 0) setModo(`salvo:${lista[0].id}`);
      setMostrarCampos(false);
      avisar(eraEdicao
        ? "Endereço atualizado neste aparelho."
        : "Endereço salvo e ligado ao seu número neste aparelho. Na próxima vez, digite o número e aperte Enter.");
    } catch {
      avisar("Não foi possível salvar o endereço agora. Confira sua internet e tente de novo.");
    } finally {
      setSalvandoEndereco(false);
    }
  }

  function validar(): string[] {
    const e: string[] = [];
    if (celular.replace(/\D/g, "").length < 10) e.push("Informe um celular/WhatsApp válido com DDD.");
    if (nome.trim().length < 2) e.push("Informe o nome do cliente.");
    if (modoEfetivo === "novo-endereco") {
      if (rua.trim().length < 3) e.push("Informe a rua/logradouro.");
      if (numero.trim().length < 1) e.push("Informe o número da residência.");
    }
    if (modoEfetivo.startsWith("salvo:") && !enderecoSelecionado) {
      e.push("Escolha um endereço salvo ou preencha o endereço abaixo.");
    }
    if (minimoBloqueado) {
      e.push(`O pedido mínimo da loja é ${formatarMoeda(MINIMO_PEDIDO)} em produtos. Faltam ${formatarMoeda(faltaParaMinimo)} para finalizar.`);
    }
    return e;
  }

  async function copiarPix() {
    try {
      await navigator.clipboard.writeText(PIX.chave);
    } catch {
      const campo = document.createElement("textarea");
      campo.value = PIX.chave;
      document.body.appendChild(campo);
      campo.select();
      document.execCommand("copy");
      campo.remove();
    }
    setPixCopiado(true);
    window.setTimeout(() => setPixCopiado(false), 3000);
  }

  return (
    <>
      <h1 className="titulo-pagina">Finalizar pedido</h1>

      <section className="bloco" aria-labelledby="resumo-itens">
        <h2 id="resumo-itens" className="bloco-titulo">Itens do pedido</h2>
        <ol className="resumo">
          {itens.map((i) => (
            <li key={i.id}>
              {i.quantidade}× {i.nome} —{" "}
              {i.preco !== null ? formatarPreco(i.preco * i.quantidade) : "preço a confirmar"}
              {i.montagem && i.montagem.length > 0 ? (
                <span className="resumo-obs">{i.montagem.join(" · ")}</span>
              ) : null}
              {i.obs ? <span className="resumo-obs">Obs.: {i.obs}</span> : null}
            </li>
          ))}
        </ol>
      </section>

      <section className="bloco" aria-labelledby="dados-cliente">
        <h2 id="dados-cliente" className="bloco-titulo">Dados do cliente</h2>
        <div className="campo-grupo">
          <label className="rotulo" htmlFor="celular">Celular / WhatsApp do Cliente *</label>
          <input id="celular" className="campo" type="tel" value={celular}
            onChange={(e) => setCelular(e.target.value)} autoComplete="tel" inputMode="tel"
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); carregarDoAparelho(); } }}
            placeholder="(00) 9 9999-9999" />
          <p className="ajuda">Já pediu neste aparelho? Digite seu número e aperte Enter para carregar seu endereço salvo.</p>
          {avisoEndereco ? <p className="ajuda" role="status">{avisoEndereco}</p> : null}
        </div>
        <div className="campo-grupo">
          <label className="rotulo" htmlFor="nome">Nome do Cliente *</label>
          <input id="nome" className="campo" value={nome} maxLength={200}
            onChange={(e) => setNome(e.target.value)} autoComplete="name" />
        </div>
        <p className="ajuda">
          <Link href="/login">Login (opcional)</Link> — entrar permite acompanhar o pedido em Meus Pedidos e usar seus endereços salvos.
        </p>
      </section>

      <section className="bloco" aria-labelledby="retirada">
        <h2 id="retirada" className="bloco-titulo">Como você quer receber?</h2>
        <fieldset className="opcoes">
          <legend className="rotulo-visual">Forma de recebimento</legend>
          <label className="opcao">
            <input type="radio" name="modo" value="balcao" checked={modoEfetivo === "balcao"}
              onChange={() => { modoTocadoRef.current = true; setModo("balcao"); setMostrarCampos(false); }} />
            <span>
              <strong>Retirada no balcão</strong>
              <span className="opcao-detalhe">{MODOS_ENTREGA[0].detalhe}</span>
            </span>
          </label>
          <label className="opcao">
            <input type="radio" name="modo" value="novo-endereco"
              checked={modoEfetivo === "novo-endereco" || modoEfetivo.startsWith("salvo:")}
              onChange={() => {
                modoTocadoRef.current = true; setEditando(null);
                if (todosSalvos.length > 0) { setModo(`salvo:${todosSalvos[0].id}`); setMostrarCampos(false); }
                else { setModo("novo-endereco"); setMostrarCampos(true); }
              }} />
            <span>
              <strong>Entrega por Uber</strong>
              <span className="opcao-detalhe">{MODOS_ENTREGA[1].detalhe}</span>
            </span>
          </label>
          {todosSalvos.map((e) => (
            <label key={e.id} className="opcao">
              <input type="radio" name="modo" value={`salvo:${e.id}`}
                checked={modoEfetivo === `salvo:${e.id}`}
                onChange={() => { modoTocadoRef.current = true; setModo(`salvo:${e.id}`); setMostrarCampos(false); }} />
              <span>
                <strong>{e.rotulo ? `Entrega por Uber — ${e.rotulo}` : "Entrega por Uber neste endereço salvo"}</strong>
                <span className="opcao-detalhe">{e.id.startsWith("aparelho-") ? mascararEndereco(e) : e.texto}</span>
                {e.origem === "salvo" || e.id.startsWith("aparelho-") ? (
                  <button type="button" className="botao botao-secundario"
                    onClick={(ev) => { ev.preventDefault(); ev.stopPropagation(); comecarEdicao(e); }}>
                    Editar
                  </button>
                ) : null}
              </span>
            </label>
          ))}
        </fieldset>
        <div className="acoes-carrinho">
          <button type="button" className="botao botao-secundario"
            onClick={() => { modoTocadoRef.current = true; setEditando(null); setModo("novo-endereco"); setMostrarCampos(true); setAvisoSalvarEndereco(""); }}>
            Adicionar endereço
          </button>
        </div>
        {logado && carregandoEnderecos ? (
          <p className="ajuda" role="status">Buscando seus endereços salvos…</p>
        ) : null}
        {minimoBloqueado ? (
          <p className="alerta" role="status">
            O pedido mínimo da loja é {formatarMoeda(MINIMO_PEDIDO)} em produtos.
            Faltam {formatarMoeda(faltaParaMinimo)} para finalizar — vale para
            retirada no balcão e para Entrega por Uber.
          </p>
        ) : null}

        {mostrarCampos && modoEfetivo === "novo-endereco" ? (
          <div className="endereco-campos">
            {editando ? (
              <p className="ajuda" role="status">
                Editando o endereço salvo{editando.tipo === "conta" ? `: ${editando.texto}` : " neste aparelho"}.
                Altere os campos e toque em Salvar alterações.
              </p>
            ) : null}
            <div className="campo-grupo">
              <label className="rotulo" htmlFor="cidade">Cidade</label>
              <input id="cidade" className="campo" value={cidade}
                onChange={(e) => setCidade(e.target.value)} />
            </div>
            <div className="campo-grupo">
              <label className="rotulo" htmlFor="rua">Rua / Logradouro / Avenida *</label>
              <input id="rua" className="campo" value={rua} maxLength={LIMITE_RUA}
                onChange={(e) => setRua(e.target.value)} />
              <p className="ajuda contador-obs" aria-live="polite">{rua.length} / {LIMITE_RUA}</p>
            </div>
            <div className="campo-grupo">
              <label className="rotulo" htmlFor="numero">Número da Residência *</label>
              <input id="numero" className="campo" value={numero} maxLength={LIMITE_NUMERO}
                onChange={(e) => setNumero(e.target.value)} />
              <p className="ajuda contador-obs" aria-live="polite">{numero.length} / {LIMITE_NUMERO}</p>
            </div>
            <div className="campo-grupo">
              <label className="rotulo" htmlFor="complemento">Complemento</label>
              <input id="complemento" className="campo" value={complemento}
                onChange={(e) => setComplemento(e.target.value)} />
            </div>
            <div className="campo-grupo">
              <label className="rotulo" htmlFor="bairro">Bairro</label>
              {BAIRROS.length > 0 ? (
                <select id="bairro" className="campo" value={bairro}
                  onChange={(e) => setBairro(e.target.value)}>
                  {bairro && !BAIRROS.includes(bairro) ? (
                    <option value={bairro}>{bairro}</option>
                  ) : null}
                  {BAIRROS.map((b) => <option key={b} value={b}>{b}</option>)}
                </select>
              ) : (
                <input id="bairro" className="campo" value={bairro} maxLength={120}
                  onChange={(e) => setBairro(e.target.value)} placeholder="Seu bairro" />
              )}
            </div>
            <div className="campo-grupo">
              <label className="rotulo" htmlFor="referencia">Ponto de Referência</label>
              <input id="referencia" className="campo" value={referencia} maxLength={LIMITE_REFERENCIA}
                onChange={(e) => setReferencia(e.target.value)} />
              <p className="ajuda contador-obs" aria-live="polite">{referencia.length} / {LIMITE_REFERENCIA}</p>
            </div>
            {avisoSalvarEndereco ? (
              <p className="alerta" role="alert">{avisoSalvarEndereco}</p>
            ) : null}
            <div className="acoes-carrinho">
              <button type="button" className="botao botao-principal" disabled={salvandoEndereco}
                onClick={salvarEnderecoDigitado}>
                {salvandoEndereco ? "Salvando…" : editando ? "Salvar alterações" : "Salvar endereço"}
              </button>
              {editando ? (
                <button type="button" className="botao botao-remover" onClick={cancelarEdicao}>
                  Cancelar edição
                </button>
              ) : null}
            </div>
          </div>
        ) : avisoSalvarEndereco ? (
          <p className="alerta alerta-info" role="status">{avisoSalvarEndereco}</p>
        ) : null}
      </section>

      <section className="bloco" aria-labelledby="descontos">
        <h2 id="descontos" className="titulo-pagina">Cupom</h2>
        <div className="campo-grupo">
          <label className="rotulo" htmlFor="cupom">Cupom de desconto</label>
          <input id="cupom" className="campo" value={cupom} maxLength={40}
            onChange={(e) => { setCupom(e.target.value); setCupomAplicado(null); setCupomErro(""); }}
            placeholder="Código do cupom (opcional)" autoComplete="off" />
          <div className="acoes-carrinho">
            <button type="button" className="botao botao-secundario" disabled={aplicandoCupom}
              onClick={aplicarCupom}>
              {aplicandoCupom ? "Conferindo…" : "Aplicar cupom"}
            </button>
            {cupomAplicado ? (
              <button type="button" className="botao botao-remover"
                onClick={() => { setCupomAplicado(null); setCupom(""); setCupomErro(""); }}>
                Remover cupom
              </button>
            ) : null}
          </div>
          {cupomAplicado ? (
            <p className="alerta alerta-info" role="status">
              <span className="cupom-confete" key={cupomAplicado.codigo} aria-hidden="true">{Array.from({ length: 10 }).map((_, n) => <i key={n} style={{ "--n": n } as React.CSSProperties} />)}</span>
              Cupom <strong>{cupomAplicado.codigo}</strong> aplicado. Desconto de{" "}
              <strong>
                {cupomAplicado.tipo === "porcentagem"
                  ? `${Number.isInteger(cupomAplicado.valor) ? cupomAplicado.valor : String(cupomAplicado.valor).replace(".", ",")}%`
                  : formatarMoeda(desconto)}
              </strong>.
            </p>
          ) : null}
          {cupomErro ? <p className="erro" role="alert">{cupomErro}</p> : null}
        </div>
      </section>

      <section className="bloco" aria-labelledby="obs">
        <h2 id="obs" className="bloco-titulo">Alguma observação?</h2>
        <div className="campo-grupo">
          <label className="rotulo-visual" htmlFor="observacao">Observação do pedido</label>
          <textarea id="observacao" className="campo" rows={3} maxLength={LIMITE_OBSERVACAO}
            value={observacao} onChange={(e) => setObservacao(e.target.value)} />
          <p className="ajuda contador-obs" aria-live="polite">
            {observacao.length} / {LIMITE_OBSERVACAO}
          </p>
        </div>
      </section>

      <section className="bloco" aria-labelledby="valores">
        <h2 id="valores" className="bloco-titulo">Resumo de valores</h2>
        <dl className="valores">
          <div><dt>Valor dos produtos</dt><dd>{formatarMoeda(total)}</dd></div>
          {cupomAplicado && desconto > 0 ? (
            <div><dt>Cupom</dt><dd>-{formatarMoeda(desconto)}</dd></div>
          ) : null}
          <div><dt>Valor total</dt><dd>{formatarMoeda(valorAPagar)}</dd></div>
        </dl>
        {modoEfetivo !== "balcao" ? (
          <p className="ajuda">Entrega por Uber: o valor do Uber é combinado pelo WhatsApp e não entra neste total.</p>
        ) : null}
        <p className="valor-pagar">Valor a pagar: <strong>{formatarMoeda(valorAPagar)}</strong></p>
        {temPendente ? (
          <p className="alerta" role="note">Há itens com preço a confirmar que não entram no total.</p>
        ) : null}
      </section>

      <section className="bloco" aria-labelledby="pagamento">
        <h2 id="pagamento" className="bloco-titulo">Pagamento</h2>
        <label className="opcao opcao-linha">
          <input type="radio" name="pagamento" value="pix" checked readOnly />
          <span><strong>PIX</strong></span>
        </label>
        <div className="pix-dados">
          {cupomAplicado && desconto > 0 ? (
            <dl className="valores">
              <div><dt>Subtotal</dt><dd>{formatarMoeda(total)}</dd></div>
              <div><dt>Cupom</dt><dd>-{formatarMoeda(desconto)}</dd></div>
            </dl>
          ) : null}
          <p>Valor a pagar no Pix: <strong>{formatarMoeda(valorAPagar)}</strong></p>
          {PIX_CONFIGURADO ? (
            <>
              <p><strong>Tipo de Chave:</strong> {PIX.tipoChave}</p>
              <p><strong>Recebedor:</strong> {PIX.recebedor}</p>
              <p className="pix-chave"><strong>Chave PIX:</strong> <span>{PIX.chave}</span></p>
              <button type="button" className="botao botao-secundario" onClick={copiarPix}>
                {pixCopiado ? "Chave copiada ✓" : "Copiar chave Pix"}
              </button>
              <p className="ajuda" role="status" aria-live="polite">
                {pixCopiado ? "Chave Pix copiada. Cole no aplicativo do seu banco para pagar." : ""}
              </p>
              <div className="pix-anexo">
                <label className="rotulo" htmlFor="comprovante">Comprovante de pagamento (Pix)</label>
                <input id="comprovante" className="campo" type="file"
                  accept="image/*,application/pdf"
                  onChange={(e) => setComprovante(e.target.files?.[0] ?? null)} />
                <p className="ajuda">
                  {comprovante
                    ? `Arquivo selecionado: ${comprovante.name}. Ele vai junto do pedido para a loja conferir o pagamento.`
                    : "Selecione a imagem ou o PDF do comprovante: ele vai junto do pedido para a loja conferir o pagamento."}
                </p>
              </div>
            </>
          ) : (
            <p className="ajuda">
              As orientações e a chave Pix para pagamento são enviadas na
              confirmação do pedido pelo WhatsApp. Envie o pedido e aguarde
              a loja confirmar por lá.
            </p>
          )}
        </div>
      </section>

      <Comprovante
        itens={itens.map((i) => ({ nome: i.nome, quantidade: i.quantidade, preco: i.preco, montagem: i.montagem, obs: i.obs }))}
        total={valorAPagar}
        taxa={taxa}
        pagamento="PIX"
        bandeira=""
        cupom={cupomAplicado?.codigo}
        desconto={desconto}
        cupomTipo={cupomAplicado?.tipo}
        cupomValor={cupomAplicado?.valor}
      />

      {erros.length > 0 ? (
        <ul className="erro" role="alert">
          {erros.map((t) => <li key={t}>{t}</li>)}
        </ul>
      ) : null}

      {fechada ? (
        <>
          <p className="alerta" role="status">
            🔴 <strong>A loja está fechada no momento</strong> e não é possível concluir novos pedidos
            agora.{mensagemFechada ? ` ${mensagemFechada}` : ""} Nosso horário de funcionamento é{" "}
            <strong>{horarioTexto}</strong> — reabrimos nesse horário. Você pode continuar olhando o
            cardápio e seu pedido fica guardado no carrinho para finalizar quando abrirmos.
          </p>
          {itens.length > 0 ? (
            <AvisoAbertura itens={itens} nomeInicial={nome} celularInicial={celular} />
          ) : null}
        </>
      ) : null}

      <div className="acoes-carrinho">
        <Link href="/carrinho" className="botao botao-secundario">Voltar para loja</Link>
        <button
          type="button"
          className="botao botao-principal botao-finalizar-brilho"
          disabled={fechada}
          onClick={async () => {
            if (fechada || enviandoRef.current) return;
            enviandoRef.current = true;
            try {
            // Confere o status na hora: fechou com o cliente no checkout, bloqueia.
            const status = await buscarStatusLoja();
            if (status && !status.aberta) {
              setFechadaAgora({ mensagem: status.mensagem });
              setErros([`A loja está fechada no momento. Horário de funcionamento: ${status.horarioTexto}.`]);
              return;
            }
            // Recalcula nome/preço/opções do catálogo antes de enviar.
            const rev = await revalidarItens(itens);
            if (rev.mudou) {
              substituirItens(rev.itens);
              setErros(["Algum item ou preço foi atualizado. Confira o pedido e toque em finalizar novamente."]);
              return;
            }
            const e = validar();
            if (e.length) { setErros(e); return; }
            // Cupom aplicado é reconferido antes de registrar: se o
            // desconto mudou, o cliente confere o total e envia de novo.
            // O uso do cupom é consumido no servidor, no registro.
            if (cupomAplicado) {
              const resultado = await conferirCupom(cupomAplicado.codigo);
              if ("erro" in resultado) {
                setCupomAplicado(null);
                setCupomErro(resultado.erro);
                setErros(["O cupom não está mais valendo para este pedido. Confira o total e toque em finalizar novamente."]);
                return;
              }
              if (Math.abs(resultado.desconto - cupomAplicado.desconto) > 0.001) {
                setCupomAplicado({ codigo: resultado.codigo, desconto: resultado.desconto, tipo: resultado.tipo, valor: resultado.valor });
                setErros(["O desconto do cupom foi atualizado. Confira o total e toque em finalizar novamente."]);
                return;
              }
            }
            setErros([]);
            setAvisoRegistro("");
            let codigoPedido: string | null = null;
            // Registra o pedido completo no servidor (logado ou visitante),
            // com comprovante do Pix: nasce em análise na tabela pedidos.
            // Se o registro falhar, avisa sem travar: o WhatsApp abre igual.
            try {
              const sb = criarClienteNavegador();
              const sessao = sb ? (await sb.auth.getSession()).data.session : null;
              const form = new FormData();
              form.set("dados", JSON.stringify({
                nome, telefone: celular, endereco: enderecoFinal,
                endereco_estruturado: modoEfetivo === "balcao" ? null
                  : enderecoSelecionado
                    ? {
                        rotulo: enderecoSelecionado.rotulo, rua: enderecoSelecionado.rua,
                        numero: enderecoSelecionado.numero, complemento: enderecoSelecionado.complemento,
                        bairro: enderecoSelecionado.bairro, cidade: enderecoSelecionado.cidade,
                        referencia: enderecoSelecionado.referencia,
                      }
                    : camposNovoEndereco,
                observacoes: observacao,
                modo: modoEfetivo === "balcao" ? "balcao" : "entrega",
                forma_pagamento: "pix",
                pagamento_detalhe: "",
                cupom_codigo: cupomAplicado?.codigo ?? "",
                desconto_esperado: cupomAplicado?.desconto,
                idempotency_key: chaveIdempotencia(),
                itens: itens.map((i) => ({
                  slug: i.slug, quantidade: i.quantidade,
                  montagem: i.montagem, obs: i.obs,
                })),
              }));
              if (PIX_CONFIGURADO && comprovante) form.set("comprovante", comprovante);
              const r = await fetch("/api/pedido", {
                method: "POST",
                headers: sessao?.access_token
                  ? { Authorization: `Bearer ${sessao.access_token}` } : undefined,
                body: form,
              });
              const d = await r.json().catch(() => null) as
                { ok?: boolean; codigo?: string | null; cupomInvalido?: boolean; minimoBloqueado?: boolean; entregaBloqueada?: boolean; lojaFechada?: boolean; erro?: string } | null;
              if (d?.ok) {
                guardarUltimoPedido(itens.map((i) => ({
                  slug: i.slug, nome: i.nome, quantidade: i.quantidade,
                  montagem: i.montagem, obs: i.obs,
                })));
                if (d.codigo) codigoPedido = d.codigo;
                idempotenciaRef.current = null; // próximo pedido, chave nova
              }
              if (!d?.ok && d?.lojaFechada) {
                setFechadaAgora({ mensagem: "" });
                setErros([d.erro ?? `A loja está fechada no momento. Horário de funcionamento: ${horarioTexto}.`]);
                return;
              }
              if (!d?.ok && r.status === 429) {
                setErros([d?.erro ?? "Muitas tentativas. Aguarde alguns minutos e tente de novo."]);
                return;
              }
              if (!d?.ok && (d?.minimoBloqueado || d?.entregaBloqueada)) {
                setErros([d.erro ?? `O pedido mínimo da loja é ${formatarMoeda(MINIMO_PEDIDO)} em produtos.`]);
                return;
              }
              if (!d?.ok && d?.cupomInvalido) {
                setCupomAplicado(null);
                setCupomErro(d.erro ?? "O cupom não está mais valendo para este pedido.");
                setErros(["Confira o total sem o cupom e toque em finalizar novamente."]);
                return;
              }
              if (!d?.ok) {
                setAvisoRegistro(
                  "Não conseguimos registrar o pedido aqui agora, mas não se preocupe: " +
                  "envie a mensagem do WhatsApp que a loja confirma por lá."
                );
              }
            } catch {
              setAvisoRegistro(
                "Não conseguimos registrar o pedido aqui agora, mas não se preocupe: " +
                "envie a mensagem do WhatsApp que a loja confirma por lá."
              );
            }
            if (modoEfetivo === "novo-endereco") salvarNoAparelho(celular, nome, camposNovoEndereco);
            setEnviado(true);
            // Mensagem do pedido no modelo da loja (o código do
            // registro fica no banco; a loja confirma pelo WhatsApp).
            void codigoPedido;
            const link = linkPedido(
              itens.map((i) => ({
                nome: i.nome, quantidade: i.quantidade, preco: i.preco,
                montagem: i.montagem, obs: i.obs,
              })),
              {
                nome,
                entrega: modoEfetivo !== "balcao", endereco: enderecoFinal,
                observacoes: observacao,
                subtotal: total, desconto, total: valorAPagar,
              }
            );
            window.open(link, "_blank", "noopener,noreferrer");
            } finally { enviandoRef.current = false; }
          }}
        >
          FINALIZAR PEDIDO PELO WHATSAPP
        </button>
      </div>

      <p className="nota-finalizacao">
        Ao finalizar, o pedido é registrado e abre uma conversa no WhatsApp com a
        mensagem do pedido pronta para você conferir e enviar.{" "}
        <strong>Isso não significa que o pedido foi recebido</strong> — a confirmação depende do
        estabelecimento.
      </p>

      {avisoRegistro ? (
        <p className="alerta" role="status">{avisoRegistro}</p>
      ) : null}

      {enviado ? (
        <div className="pedido-enviado-check" role="status" aria-label="Pedido enviado">
          <svg viewBox="0 0 72 72" aria-hidden="true"><circle cx="36" cy="36" r="32" /><path d="M22 37.5 32 47 51 26" /></svg>
        </div>
      ) : null}
      {enviado ? (
        <p className="alerta alerta-info" role="status">
          A conversa foi aberta em outra aba com a mensagem do pedido. Envie a mensagem para concluir.
        </p>
      ) : null}
    </>
  );
}
