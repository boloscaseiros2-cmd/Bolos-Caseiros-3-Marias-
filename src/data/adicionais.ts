// =====================================================================
// COMPLEMENTOS / OPÇÕES — Bolos Caseiros 3 Marias (montagem do item).
// Sabores, tamanhos e preços fiéis ao cardápio fonte (28/12/2026).
//
// Um produto pode ter vários grupos de opções. Cada grupo:
//   id         identificador único dentro do produto (ex.: "tamanho")
//   titulo     título exibido na tela (ex.: "Escolha o tamanho")
//   min        mínimo de escolhas: 0 = opcional; > 0 = obrigatório
//              (sem o mínimo, o cliente não adiciona e o servidor recusa)
//   max        máximo de escolhas (1 = escolha única, liga/desliga)
//   tipo       "unica" quando max = 1; "quantidade" quando pode vários
//   definePreco  true = o preço da opção SUBSTITUI o preço do produto
//              (ex.: tamanho P/M/G). Sem isso, o preço da opção SOMA.
//   opcoes     lista de { nome, preco? } — preco ausente/0 = grátis;
//              preco > 0 = adicional pago (soma, ou define se definePreco)
//
// Para ligar grupos a um produto: adicione o slug dele em POR_PRODUTO
// abaixo. Para valer para uma categoria inteira, trate em gruposDe().
// Produto sem entrada aqui simplesmente não tem complementos.
// =====================================================================
export type Opcao = { nome: string; preco?: number };
export type Grupo = {
  id: string;
  titulo: string;
  min: number; // 0 = opcional
  max: number;
  tipo: "unica" | "quantidade";
  definePreco?: boolean; // o preço da opção substitui o preço do produto
  opcoes: Opcao[];
};

export type Escolhas = Record<string, string[]>;

// Primeiro grupo obrigatório (min > 0) sem o mínimo de escolhas, ou null.
// É a mesma regra que a tela usa para bloquear "Adicionar" — o servidor
// impõe de novo na venda, sem inventar mínimo onde min = 0 (opcional).
export function grupoSemMinimo(grupos: Grupo[], escolhas: Escolhas): Grupo | null {
  return grupos.find((g) => (escolhas[g.id] ?? []).length < g.min) ?? null;
}

// Atalho para criar grupo: tipo sai do max (1 = única, mais = quantidade).
const grupo = (id: string, titulo: string, min: number, max: number, opcoes: Opcao[]): Grupo =>
  ({ id, titulo, min, max, tipo: max === 1 ? "unica" : "quantidade", opcoes });

// Grupo obrigatório que define o preço (tamanho/opção com preço próprio).
const definePreco = (id: string, titulo: string, opcoes: Opcao[]): Grupo =>
  ({ ...grupo(id, titulo, 1, 1, opcoes), definePreco: true });

// Tamanho Pequeno/Grande dos bolos recheados (preços exatos por produto).
const tamanhoBolo = (pequeno: number, grande: number): Grupo =>
  definePreco("tamanho", "Escolha o tamanho", [
    { nome: "Pequeno", preco: pequeno },
    { nome: "Grande", preco: grande },
  ]);

// slug do produto -> grupos dele. Produto sem entrada não tem grupo.
const POR_PRODUTO: Record<string, Grupo[]> = {
  // Sobremesas da Vovó
  "bolos-de-pote-200g": [
    grupo("sabor", "Escolha o sabor", 1, 1, [
      { nome: "Brigadeiro" },
      { nome: "Prestígio com brigadeiro" },
      { nome: "Sensação com chocolate" },
      { nome: "Ninho com chocolate" },
      { nome: "Maracujá com chocolate" },
    ]),
  ],
  "banoffee-em-pote": [
    definePreco("tamanho", "Escolha o tamanho", [
      { nome: "P - 160g", preco: 18.9 },
      { nome: "G - 400g", preco: 42.9 },
    ]),
  ],
  "caldas-artesanais-e-mousses": [
    definePreco("opcao", "Escolha a opção", [
      { nome: "Calda de chocolate", preco: 7.9 },
      { nome: "Mousse de leite ninho", preco: 12.9 },
      { nome: "Mousse de maracujá", preco: 12.9 },
      { nome: "Calda de morango", preco: 7.9 },
      { nome: "Brigadeiro cremoso", preco: 12.9 },
    ]),
  ],
  // Pudim: sem grupo — a fonte cita opções de tamanho sem preços
  // (divergência registrada em catalogo.ts; não inventar tamanhos).

  // Bolos recheados das vovós três Marias
  "brigadeiro-com-brigadeiro": [tamanhoBolo(59.9, 64.9)],
  "prestigio-com-brigadeiro": [tamanhoBolo(59.9, 68.9)],
  "bolo-de-cenoura-com-cobertura-e-recheio-de-brigadeiro": [tamanhoBolo(49.9, 59.9)],
  "ninho-com-brigadeiro": [tamanhoBolo(59.9, 68.9)],
  "kit-kat": [tamanhoBolo(62.9, 72.9)],
  "ninho-com-morango": [tamanhoBolo(62.9, 72.9)],
  "maracuja-brigadeiro": [tamanhoBolo(59.9, 68.9)],
  "maracuja-com-prestigio": [tamanhoBolo(59.9, 68.9)],

  // Bolos Simples: pequeno no preço atual, grande R$ 34,90;
  // milho e fubá com queijo grande R$ 36,90 (Gustavo, 28/12/2026).
  "bolo-de-cenoura": [tamanhoBolo(22.9, 34.9)],
  "bolo-de-chocolate": [tamanhoBolo(22.9, 34.9)],
  "bolo-de-fuba-com-queijo": [tamanhoBolo(24.9, 36.9)],
  "bolo-de-laranja": [tamanhoBolo(22.9, 34.9)],
  "bolo-de-milho": [tamanhoBolo(24.9, 36.9)],
  "bolo-mesclado": [tamanhoBolo(22.9, 34.9)],

  // Bebidas
  "refrigerante-2-litros": [
    grupo("sabor", "Escolha o sabor", 0, 1, [
      { nome: "Coca-Cola" },
      { nome: "Guaraná" },
    ]),
  ],
};

export function gruposDe(slug: string, categoria: string): Grupo[] {
  if (POR_PRODUTO[slug]) return POR_PRODUTO[slug];
  void categoria;
  return [];
}

// true quando o preço depende da opção escolhida ("A partir de").
export const temTamanho = (slug: string, categoria: string) =>
  gruposDe(slug, categoria).some((g) => g.definePreco);

// Soma ao preço base o valor de cada opção escolhida que tem preço próprio.
// Se o preço do produto não é conhecido (null), o total também fica a confirmar.
export function precoComExtras(
  base: number | null,
  grupos: Grupo[],
  escolhas: Escolhas
): number | null {
  let total = base;
  let adicionais = 0;
  for (const g of grupos) {
    for (const nome of escolhas[g.id] ?? []) {
      const preco = g.opcoes.find((o) => o.nome === nome)?.preco ?? 0;
      if (g.definePreco) total = preco;
      else adicionais += preco;
    }
  }
  return total === null ? null : Math.round((total + adicionais) * 100) / 100;
}
