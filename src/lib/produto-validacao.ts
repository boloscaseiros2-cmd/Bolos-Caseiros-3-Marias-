// Validação pura do produto editável (fase B) e leitura defensiva de
// produto vindo do banco ou de /api/catalogo. Sem imports de servidor:
// roda igual na rota admin, no navegador e no script de testes
// (scripts/testar-produtos.mjs). Nada aqui inventa produto/preço: valor
// estranho é recusado (escrita) ou descartado (leitura), nunca corrigido
// para um dado que a loja não passou.

import type { Produto } from "@/data/catalogo";
import type { Grupo } from "@/data/adicionais";

export const NOME_MIN = 2;
export const NOME_MAX = 120;
export const PRECO_MAX = 100_000;
export const DESCRICAO_MAX = 500;
export const SLUG_MAX = 120;

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function slugValido(slug: unknown): slug is string {
  return typeof slug === "string" && slug.length <= SLUG_MAX && SLUG_RE.test(slug);
}

// Slug a partir do nome: sem acento, minúsculas e hífens. Nome sem
// nenhuma letra/número aproveitável cai em "produto" (a unicidade é
// garantida por slugUnico, nunca sobrescrevendo outro produto).
export function slugDeNome(nome: string): string {
  const base = nome
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, SLUG_MAX)
    .replace(/-+$/g, "");
  return base || "produto";
}

export function slugUnico(nome: string, existentes: Iterable<string>): string {
  const usados = new Set(existentes);
  const base = slugDeNome(nome);
  if (!usados.has(base)) return base;
  for (let n = 2; ; n++) {
    const sufixo = `-${n}`;
    const candidato = base.slice(0, SLUG_MAX - sufixo.length).replace(/-+$/g, "") + sufixo;
    if (!usados.has(candidato)) return candidato;
  }
}

export type ProdutoEditado = {
  /** Slug existente (edição) ou null (produto novo, slug sai do nome). */
  slug: string | null;
  nome: string;
  categoria: string;
  /** null = preço a confirmar (pendente). */
  preco: number | null;
  observacao: string;
  pausado: boolean;
  destaque: boolean;
  selo: string;
  precoAntigo: number | null;
  /** Grupos editados pela dona; null = preservar os do banco. */
  grupos: Grupo[] | null;
};

export type ValidacaoProduto =
  | { ok: true; produto: ProdutoEditado }
  | { ok: false; erro: string };

// Corpo do POST /api/admin/produto conferido campo a campo. Grupos de
// complementos NÃO são editáveis nesta fase: qualquer "grupos" no corpo
// é ignorado aqui e o servidor preserva os que já existem no banco.
export function validarProdutoAdmin(corpo: Record<string, unknown>): ValidacaoProduto {
  let slug: string | null = null;
  if (corpo.slug !== undefined && corpo.slug !== null && corpo.slug !== "") {
    if (!slugValido(corpo.slug)) return { ok: false, erro: "Produto inválido." };
    slug = corpo.slug;
  }

  const nome = typeof corpo.nome === "string" ? corpo.nome.trim() : "";
  if (nome.length < NOME_MIN || nome.length > NOME_MAX) {
    return { ok: false, erro: `O nome precisa ter de ${NOME_MIN} a ${NOME_MAX} letras.` };
  }

  const categoria = typeof corpo.categoria === "string" ? corpo.categoria : "";
  if (!slugValido(categoria)) {
    return { ok: false, erro: "Escolha uma categoria da loja." };
  }

  // Preço: número de 0 a 100000 com no máximo 2 casas, ou null
  // (preço a confirmar). Texto numérico não passa: quem manda é a
  // folha de edição, sempre com número ou null.
  let preco: number | null;
  if (corpo.preco === null || corpo.preco === undefined) {
    preco = null;
  } else if (typeof corpo.preco !== "number" || !Number.isFinite(corpo.preco)) {
    return { ok: false, erro: "Informe um preço válido ou marque preço a confirmar." };
  } else if (corpo.preco < 0 || corpo.preco > PRECO_MAX) {
    return { ok: false, erro: "O preço está fora do valor aceito." };
  } else if (Math.abs(corpo.preco * 100 - Math.round(corpo.preco * 100)) > 1e-9) {
    return { ok: false, erro: "O preço pode ter no máximo duas casas depois da vírgula." };
  } else {
    preco = Math.round(corpo.preco * 100) / 100;
  }

  const observacao = typeof corpo.observacao === "string" ? corpo.observacao.trim() : "";
  if (observacao.length > DESCRICAO_MAX) {
    return { ok: false, erro: `A descrição pode ter no máximo ${DESCRICAO_MAX} letras.` };
  }

  const selo = typeof corpo.selo === "string" ? corpo.selo : "";
  if (!["", "mais-vendido", "novo"].includes(selo)) {
    return { ok: false, erro: "Escolha um selo da lista." };
  }
  let precoAntigo: number | null = null;
  if (corpo.precoAntigo !== undefined && corpo.precoAntigo !== null) {
    if (typeof corpo.precoAntigo !== "number" || !Number.isFinite(corpo.precoAntigo)
      || corpo.precoAntigo <= 0 || corpo.precoAntigo > PRECO_MAX
      || Math.abs(corpo.precoAntigo * 100 - Math.round(corpo.precoAntigo * 100)) > 1e-9) {
      return { ok: false, erro: "Informe um preço antigo válido ou deixe em branco." };
    }
    precoAntigo = Math.round(corpo.precoAntigo * 100) / 100;
    if (preco !== null && precoAntigo <= preco) {
      return { ok: false, erro: "O preço antigo precisa ser maior que o preço atual." };
    }
  }
  if (corpo.destaque !== undefined && typeof corpo.destaque !== "boolean") {
    return { ok: false, erro: "Produto inválido." };
  }
  if (corpo.pausado !== undefined && typeof corpo.pausado !== "boolean") {
    return { ok: false, erro: "Produto inválido." };
  }

  const grupos = Array.isArray(corpo.grupos)
    ? sanitizarGrupos(corpo.grupos)
    : null;

  return {
    ok: true,
    produto: { slug, nome, categoria, preco, observacao, pausado: corpo.pausado === true, destaque: corpo.destaque === true, selo, precoAntigo, grupos },
  };
}

// Grupos de complementos vindos do jsonb do banco (ou de /api/catalogo),
// conferidos um a um: grupo/opção estranho sai, preço inválido vira
// opção sem preço (grátis, como no código) e definePreco só vale com
// preço em todas as opções — sem isso não há preço confiável.
export function sanitizarGrupos(bruto: unknown): Grupo[] {
  if (!Array.isArray(bruto)) return [];
  const grupos: Grupo[] = [];
  const ids = new Set<string>();
  for (const item of bruto.slice(0, 20)) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const g = item as Record<string, unknown>;
    const id = typeof g.id === "string" ? g.id.trim().slice(0, 60) : "";
    const titulo = typeof g.titulo === "string" ? g.titulo.trim().slice(0, 120) : "";
    if (!id || !titulo || ids.has(id)) continue;
    const opcoesBrutas = Array.isArray(g.opcoes) ? g.opcoes : [];
    const opcoes: { nome: string; preco?: number }[] = [];
    const nomes = new Set<string>();
    for (const op of opcoesBrutas.slice(0, 60)) {
      if (!op || typeof op !== "object" || Array.isArray(op)) continue;
      const o = op as Record<string, unknown>;
      const nome = typeof o.nome === "string" ? o.nome.trim().slice(0, 80) : "";
      if (!nome || nomes.has(nome)) continue;
      nomes.add(nome);
      const preco = typeof o.preco === "number" && Number.isFinite(o.preco)
        && o.preco >= 0 && o.preco <= PRECO_MAX
        ? Math.round(o.preco * 100) / 100
        : undefined;
      opcoes.push(preco === undefined ? { nome } : { nome, preco });
    }
    if (!opcoes.length) continue;
    const maxBruto = typeof g.max === "number" && Number.isInteger(g.max) ? g.max : 1;
    const max = Math.min(opcoes.length, Math.max(1, maxBruto));
    const minBruto = typeof g.min === "number" && Number.isInteger(g.min) ? g.min : 0;
    const min = Math.min(max, Math.max(0, minBruto));
    const definePreco = g.definePreco === true
      && opcoes.every((o) => typeof o.preco === "number");
    ids.add(id);
    grupos.push({
      id,
      titulo,
      min,
      max,
      tipo: max === 1 ? "unica" : "quantidade",
      ...(definePreco ? { definePreco: true } : {}),
      opcoes,
    });
  }
  return grupos;
}

// Foto aceita na leitura: caminho do próprio site (/fotos/...) ou URL
// https (bucket público produtos-fotos). Qualquer outra coisa vira
// null (marcador da categoria), nunca foto de outro produto.
function fotoValida(bruto: unknown): string | null {
  if (typeof bruto !== "string") return null;
  const foto = bruto.trim();
  if (!foto || foto.length > 600) return null;
  if (foto.startsWith("/") && !foto.startsWith("//")) return foto;
  try {
    return new URL(foto).protocol === "https:" ? foto : null;
  } catch {
    return null;
  }
}

// Linha do banco (ou item de /api/catalogo) -> Produto da tela.
// null = linha inutilizável (slug/nome/categoria inválidos): quem chama
// descarta a linha; se nenhuma sobrar, vale o catálogo do código.
export function produtoDaLinha(linha: unknown): Produto | null {
  if (!linha || typeof linha !== "object" || Array.isArray(linha)) return null;
  const l = linha as Record<string, unknown>;
  if (!slugValido(l.slug)) return null;
  const nome = typeof l.nome === "string" ? l.nome.trim() : "";
  if (nome.length < 1 || nome.length > NOME_MAX) return null;
  const categoria = typeof l.categoria === "string" ? l.categoria : "";
  if (!slugValido(categoria)) return null;

  // numeric do PostgREST pode vir como número ou texto ("14.90").
  const precoBruto = typeof l.preco === "string" && l.preco.trim() !== ""
    ? Number(l.preco)
    : l.preco;
  const preco = typeof precoBruto === "number" && Number.isFinite(precoBruto)
    && precoBruto >= 0 && precoBruto <= PRECO_MAX
    ? Math.round(precoBruto * 100) / 100
    : null;

  return {
    slug: l.slug,
    nome,
    categoria,
    preco,
    observacao: typeof l.observacao === "string"
      ? l.observacao.trim().slice(0, DESCRICAO_MAX)
      : "",
    pendente: preco === null ? true : l.pendente === true,
    foto: fotoValida(l.foto),
    pausado: l.pausado === true,
    destaque: l.destaque === true,
    selo: ["mais-vendido", "novo"].includes(String(l.selo ?? "")) ? String(l.selo) : "",
    precoAntigo: (() => {
      const v = typeof l.preco_antigo === "string" ? Number(l.preco_antigo) : l.preco_antigo;
      return typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.round(v * 100) / 100 : null;
    })(),
    grupos: sanitizarGrupos(l.grupos),
  };
}

// O que o cliente pode ver: pausado (esgotado) some do cardápio
// público — busca, destaques, /api/catalogo e preço do pedido.
export function produtosPublicos(produtos: Produto[]): Produto[] {
  return produtos.filter((p) => !p.pausado);
}
