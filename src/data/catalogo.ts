// =====================================================================
// CATÁLOGO — Bolos Caseiros 3 Marias (fonte única do cardápio).
//
// Fonte oficial: cardapio-bolos-caseiros-3-marias.txt (coletado no
// iFood em 28/12/2026): 21 produtos em 4 categorias, preços e
// descrições fiéis ao arquivo, sem nada inventado. Fotos reais em
// public/fotos/ (produtos 11 e 13-20 com imagem gerada, conforme a
// fonte). Complementos/tamanhos em src/data/adicionais.ts; dados da
// loja em src/config/loja.ts.
//
// DIVERGÊNCIA REGISTRADA: o Pudim de Leite Condensado consta na fonte
// como "a partir de R$ 35,90 (com opções de tamanho)", mas os preços
// dos tamanhos não foram fornecidos. Cadastrado a R$ 35,90 sem grupo
// de tamanho — não inventar tamanhos/preços; completar quando a loja
// passar os valores.
// =====================================================================
// Fase B: o catálogo editável mora no banco (supabase/008_produtos.sql,
// seed destes 21 produtos) e é lido no servidor com fallback total
// para esta lista — sem SQL/banco, vale o código, como sempre.

import type { Grupo } from "@/data/adicionais";

export type Categoria = {
  /** Identificador único na URL, sem espaços/acentos (ex.: "lanches"). */
  slug: string;
  /** Nome exibido no trilho e no título da seção. */
  nome: string;
  /** Emoji exibido ao lado do nome no trilho (opcional). */
  emoji?: string;
};

export type Produto = {
  /** Identificador único na URL, sem espaços/acentos (ex.: "produto-1"). */
  slug: string;
  /** Nome exibido no card e na página do produto. */
  nome: string;
  /** Slug da categoria (precisa existir em CATEGORIAS). */
  categoria: string;
  /**
   * Preço em reais (ex.: 19.9). null = preço a confirmar.
   * Se o produto tem grupo definePreco em adicionais.ts (ex.: tamanho),
   * este é o preço inicial/menor e a opção escolhida define o final.
   */
  preco: number | null;
  /** Descrição curta do produto. "" = sem descrição. */
  observacao: string;
  /** true = mostra "Preço a confirmar" e o item não entra no total. */
  pendente: boolean;
  /**
   * Foto do produto: caminho em public/ (ex.: "/fotos/produto-1.jpg")
   * ou URL pública. null/ausente = marcador com o emoji da categoria.
   */
  foto?: string | null;
  /** true = pausado/esgotado: some para o cliente, admin vê com selo. */
  pausado?: boolean;
  /** true = destaque: entra no leque/carrossel do começo da home. */
  destaque?: boolean;
  /** Selo do card: "mais-vendido", "novo" ou ""/ausente = nenhum. */
  selo?: string;
  /** Preço antigo da promoção (só exibição; venda é `preco`). */
  precoAntigo?: number | null;
  /** Grupos vindos do banco (fase B); ausente = gruposDe do código. */
  grupos?: Grupo[];
};

// A ordem desta lista é a ordem do trilho e das seções na página inicial.
export const CATEGORIAS: Categoria[] = [
  { slug: "sobremesas-da-vovo", nome: "Sobremesas da Vovó", emoji: "🍮" },
  { slug: "bolos-recheados", nome: "Bolos recheados das vovós três Marias", emoji: "🎂" },
  { slug: "bolos-simples", nome: "Bolos Simples das Vovós três Marias", emoji: "🍰" },
  { slug: "bebidas", nome: "Bebidas", emoji: "🥤" },
];

export const PRODUTOS: Produto[] = [
  // --- Sobremesas da Vovó ---
  {
    slug: "bolos-de-pote-200g",
    nome: "Bolos de pote - 200g",
    categoria: "sobremesas-da-vovo",
    preco: 14.9,
    observacao: "Bolos de pote artesanais. Escolha 1 sabor.",
    pendente: false,
    foto: "/fotos/01-bolos-de-pote-200g.jpg",
  },
  {
    slug: "banoffee-em-pote",
    nome: "Banoffee - (Banoffee em pote)",
    categoria: "sobremesas-da-vovo",
    preco: 18.9,
    observacao: "Banana, doce de leite, chantilly e canela.",
    pendente: false,
    foto: "/fotos/02-banoffee-em-pote.jpg",
  },
  {
    slug: "caldas-artesanais-e-mousses",
    nome: "Caldas Artesanais e Mousses para Bolos",
    categoria: "sobremesas-da-vovo",
    preco: 7.9,
    observacao: "Caldas e mousses artesanais para bolos (200g). Escolha a opção.",
    pendente: false,
    foto: "/fotos/03-caldas-artesanais-e-mousses.jpg",
  },
  {
    slug: "pudim-leite-condensado",
    nome: "Pudim Leite Condensado",
    categoria: "sobremesas-da-vovo",
    preco: 35.9,
    observacao: "Pudim de leite condensado caseiro.",
    pendente: false,
    foto: "/fotos/04-pudim-leite-condensado.jpg",
  },
  {
    slug: "torta-de-morango-com-chantilly-no-pote",
    nome: "Torta de morango com chantilly no pote",
    categoria: "sobremesas-da-vovo",
    preco: 19.9,
    observacao: "Torta de morango com chantilly no pote. Serve 1 pessoa.",
    pendente: false,
    foto: "/fotos/05-torta-de-morango-com-chantilly-no-pote.jpg",
  },
  // --- Bolos recheados das vovós três Marias (Pequeno/Grande) ---
  {
    slug: "brigadeiro-com-brigadeiro",
    nome: "Brigadeiro com brigadeiro",
    categoria: "bolos-recheados",
    preco: 59.9,
    observacao: "Bolo de chocolate recheado e coberto com brigadeiro.",
    pendente: false,
    foto: "/fotos/06-brigadeiro-com-brigadeiro.jpg",
  },
  {
    slug: "prestigio-com-brigadeiro",
    nome: "Prestígio com brigadeiro",
    categoria: "bolos-recheados",
    preco: 59.9,
    observacao: "Bolo de chocolate com prestígio (coco) e brigadeiro.",
    pendente: false,
    foto: "/fotos/07-prestigio-com-brigadeiro.jpg",
  },
  {
    slug: "bolo-de-cenoura-com-cobertura-e-recheio-de-brigadeiro",
    nome: "Bolo de cenoura com cobertura e recheio de brigadeiro",
    categoria: "bolos-recheados",
    preco: 49.9,
    observacao: "Bolo de cenoura com cobertura e recheio de brigadeiro.",
    pendente: false,
    foto: "/fotos/08-bolo-de-cenoura-com-cobertura-e-recheio-de-brigadeiro.jpg",
  },
  {
    slug: "ninho-com-brigadeiro",
    nome: "Ninho com brigadeiro",
    categoria: "bolos-recheados",
    preco: 59.9,
    observacao: "Bolo com recheio de leite ninho e brigadeiro. Serve 4 pessoas.",
    pendente: false,
    foto: "/fotos/09-ninho-com-brigadeiro.jpg",
  },
  {
    slug: "kit-kat",
    nome: "Kit Kat",
    categoria: "bolos-recheados",
    preco: 62.9,
    observacao: "Bolo Kit Kat. Serve 4 pessoas.",
    pendente: false,
    foto: "/fotos/10-kit-kat.jpg",
  },
  {
    slug: "ninho-com-morango",
    nome: "Ninho com morango",
    categoria: "bolos-recheados",
    preco: 62.9,
    observacao: "Bolo com ninho e morango.",
    pendente: false,
    foto: "/fotos/11-ninho-com-morango.jpg",
  },
  {
    slug: "maracuja-brigadeiro",
    nome: "Maracujá brigadeiro",
    categoria: "bolos-recheados",
    preco: 59.9,
    observacao: "Bolo mesclado com mousse de maracujá e brigadeiro.",
    pendente: false,
    foto: "/fotos/12-maracuja-brigadeiro.jpg",
  },
  {
    slug: "maracuja-com-prestigio",
    nome: "Maracujá com prestígio",
    categoria: "bolos-recheados",
    preco: 59.9,
    observacao: "Bolo com maracujá e prestígio.",
    pendente: false,
    foto: "/fotos/13-maracuja-com-prestigio.jpg",
  },
  // --- Bolos Simples das Vovós três Marias ---
  {
    slug: "bolo-de-cenoura",
    nome: "Bolo de cenoura",
    categoria: "bolos-simples",
    preco: 22.9,
    observacao: "Bolo caseiro de cenoura sem cobertura, aprox. 550g.",
    pendente: false,
    foto: "/fotos/14-bolo-de-cenoura.jpg",
  },
  {
    slug: "bolo-de-chocolate",
    nome: "Bolo de chocolate",
    categoria: "bolos-simples",
    preco: 22.9,
    observacao: "Bolo caseiro de chocolate.",
    pendente: false,
    foto: "/fotos/15-bolo-de-chocolate.jpg",
  },
  {
    slug: "bolo-de-fuba-com-queijo",
    nome: "Bolo de fubá com queijo",
    categoria: "bolos-simples",
    preco: 24.9,
    observacao: "Bolo de fubá com queijo.",
    pendente: false,
    foto: "/fotos/16-bolo-de-fuba-com-queijo.jpg",
  },
  {
    slug: "bolo-de-laranja",
    nome: "Bolo de laranja",
    categoria: "bolos-simples",
    preco: 22.9,
    observacao: "Bolo caseiro de laranja.",
    pendente: false,
    foto: "/fotos/17-bolo-de-laranja.jpg",
  },
  {
    slug: "bolo-de-milho",
    nome: "Bolo de milho",
    categoria: "bolos-simples",
    preco: 24.9,
    observacao: "Bolo de milho verde caseiro.",
    pendente: false,
    foto: "/fotos/18-bolo-de-milho.jpg",
  },
  {
    slug: "bolo-mesclado",
    nome: "Bolo mesclado",
    categoria: "bolos-simples",
    preco: 22.9,
    observacao: "Bolo mesclado (baunilha e chocolate).",
    pendente: false,
    foto: "/fotos/19-bolo-mesclado.jpg",
  },
  // --- Bebidas ---
  {
    slug: "refrigerante-2-litros",
    nome: "Refrigerante 2 litros",
    categoria: "bebidas",
    preco: 14.9,
    observacao: "Opções de sabor conforme disponibilidade (ex.: Coca-Cola, Guaraná e outros).",
    pendente: false,
    foto: "/fotos/20-refrigerante-2-litros.jpg",
  },
  {
    slug: "refrigerante-lata",
    nome: "Refrigerante lata",
    categoria: "bebidas",
    preco: 6.9,
    observacao: "Opções de sabor conforme disponibilidade.",
    pendente: false,
    foto: "/fotos/21-refrigerante-lata.jpg",
  },
];

export function formatarPreco(v: number | null): string {
  if (v === null) return "Preço a confirmar";
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function porCategoria(slug: string): Produto[] {
  return PRODUTOS.filter((p) => p.categoria === slug);
}

export function emojiDaCategoria(slug: string): string {
  return CATEGORIAS.find((c) => c.slug === slug)?.emoji ?? "🍽️";
}

// Busca por palavras: cada palavra digitada precisa aparecer no nome, na
// categoria ou na observação do produto (sem acento, singular ou plural).
// Ex.: buscar "bolo cenoura" acha os bolos de cenoura.
// Para aceitar um sinônimo da sua loja, adicione um grupo em gruposDaBusca
// (ex.: if (p === "refri") return ["refri", "refrigerante"];) — só termos
// de produtos que existem de verdade no catálogo.
const PALAVRAS_PARADAS = new Set(["de", "da", "do", "das", "dos", "com", "c", "e", "a", "o", "as", "os", "ao", "em", "no", "na"]);

function normalizarBusca(texto: string): string {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function singular(palavra: string): string {
  return palavra.length > 3 && palavra.endsWith("s") ? palavra.slice(0, -1) : palavra;
}

function palavrasDe(texto: string): string[] {
  const norm = normalizarBusca(texto);
  return norm ? norm.split(" ").map(singular) : [];
}

// Cada palavra da busca vira um grupo de alternativas aceitas no produto.
function gruposDaBusca(termo: string): string[][] {
  return normalizarBusca(termo)
    .split(" ")
    .filter((p) => p && !PALAVRAS_PARADAS.has(p))
    .map(singular)
    .map((p) => [p]);
}

function grupoCasa(grupo: string[], palavras: string[]): boolean {
  return grupo.some((alt) =>
    palavras.some((p) => p === alt || (alt.length >= 3 && p.startsWith(alt))),
  );
}

// Pontuação da busca: -1 = não casa; maior = mais relevante (nome pesa
// mais que categoria, que pesa mais que observação).
export function pontuarBusca(termo: string, nome: string, categoriaNome: string, observacao = ""): number {
  const grupos = gruposDaBusca(termo);
  if (grupos.length === 0) return -1;
  const doNome = palavrasDe(nome);
  const daCategoria = palavrasDe(categoriaNome);
  const daObs = palavrasDe(observacao);
  let pontos = 0;
  for (const grupo of grupos) {
    if (grupoCasa(grupo, doNome)) pontos += 3;
    else if (grupoCasa(grupo, daCategoria)) pontos += 2;
    else if (grupoCasa(grupo, daObs)) pontos += 1;
    else return -1;
  }
  if (normalizarBusca(nome).includes(normalizarBusca(termo))) pontos += 10;
  return pontos;
}

export function correspondeBusca(termo: string, nome: string, categoriaNome: string, observacao = ""): boolean {
  return pontuarBusca(termo, nome, categoriaNome, observacao) >= 0;
}

// Busca numa lista qualquer (catálogo do banco via /api/catalogo ou
// o do código): mesma pontuação de sempre.
export function buscarEm(produtos: Produto[], termo: string): Produto[] {
  termo = termo.slice(0, 80); // busca é texto local, sem SQL; teto evita termo absurdo
  if (!termo.trim()) return [];
  const nomeCategoria = new Map(CATEGORIAS.map((c) => [c.slug, c.nome]));
  return produtos
    .map((p) => ({ p, pontos: pontuarBusca(termo, p.nome, nomeCategoria.get(p.categoria) ?? p.categoria, p.observacao) }))
    .filter((x) => x.pontos >= 0)
    .sort((a, b) => b.pontos - a.pontos)
    .map((x) => x.p);
}

// Exemplo de observação personalizado por produto (placeholder do campo
// "Alguma observação?"): sempre dentro do contexto do item — nada de
// exemplo genérico de outro tipo de comida. Produto novo sem exemplo
// cai no exemplo da categoria; categoria nova, no genérico da loja.
const EXEMPLOS_OBSERVACAO: Record<string, string> = {
  "bolos-de-pote-200g": "Ex.: menos doce, por favor",
  "banoffee-em-pote": "Ex.: capricha no chantilly, por favor",
  "caldas-artesanais-e-mousses": "Ex.: é para acompanhar um bolo de cenoura",
  "pudim-leite-condensado": "Ex.: com bastante calda, por favor",
  "torta-de-morango-com-chantilly-no-pote": "Ex.: bem gelada, por favor",
  "brigadeiro-com-brigadeiro": "Ex.: capricha no brigadeiro da cobertura",
  "prestigio-com-brigadeiro": "Ex.: capricha no coco do prestígio",
  "bolo-de-cenoura-com-cobertura-e-recheio-de-brigadeiro": "Ex.: capricha na cobertura de chocolate",
  "ninho-com-brigadeiro": "Ex.: capricha no recheio de ninho",
  "kit-kat": "Ex.: é para aniversário, capricha na montagem",
  "ninho-com-morango": "Ex.: capricha nos morangos, por favor",
  "maracuja-brigadeiro": "Ex.: bem gelado, por favor",
  "maracuja-com-prestigio": "Ex.: bem gelado, por favor",
  "bolo-de-cenoura": "Ex.: fatia grossa, por favor",
  "bolo-de-chocolate": "Ex.: bem fofinho, por favor",
  "bolo-de-fuba-com-queijo": "Ex.: capricha no queijo, por favor",
  "bolo-de-laranja": "Ex.: bem molhadinho, por favor",
  "bolo-de-milho": "Ex.: bem cremoso, por favor",
  "bolo-mesclado": "Ex.: capricha na parte de chocolate",
  "refrigerante-2-litros": "Ex.: bem gelado, por favor",
  "refrigerante-lata": "Ex.: bem gelado, por favor",
};

const EXEMPLOS_OBSERVACAO_CATEGORIA: Record<string, string> = {
  "sobremesas-da-vovo": "Ex.: bem gelado, por favor",
  "bolos-recheados": "Ex.: capricha no recheio, por favor",
  "bolos-simples": "Ex.: bem fofinho, por favor",
  "bebidas": "Ex.: bem gelado, por favor",
};

export function exemploObservacao(slug: string, categoria?: string): string {
  return (
    EXEMPLOS_OBSERVACAO[slug] ??
    (categoria ? EXEMPLOS_OBSERVACAO_CATEGORIA[categoria] : undefined) ??
    "Ex.: algum capricho especial? Conta aqui"
  );
}

export function buscar(termo: string): Produto[] {
  return buscarEm(PRODUTOS, termo);
}
