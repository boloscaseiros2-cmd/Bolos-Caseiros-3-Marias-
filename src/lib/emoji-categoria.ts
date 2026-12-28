// Emoji da categoria escolhido automaticamente pelo nome (Gustavo,
// 28/12/2026): quem adiciona/renomeia só digita o nome; o emoji é
// sugerido por esta pesquisa de palavras e fica fixo, sem campo para
// alterar. Vale na tela (prévia) e no servidor (valor gravado).
const REGRAS: [RegExp, string][] = [
  [/bebida|refrigerante|refri|suco|agua|água|cerveja|vinho|cha|chá|cafe|café|leite|vitamina|milkshake/i, "🥤"],
  [/cafe|café|expresso|cappuccino/i, "☕"],
  [/chocolate|brigadeiro|nutella|cacau/i, "🍫"],
  [/morango|fruta|frutas|acai|açaí|banana|maca|maçã|laranja|limao|limão|abacaxi|uva/i, "🍓"],
  [/pudim|sobremesa|doce|doces|mousse|gelado|sorvete|pave|pavê|torta/i, "🍮"],
  [/salgado|salgados|coxinha|pastel|empada|esfiha|pao|pão|queijo|lanche|sanduiche|sanduíche/i, "🥐"],
  [/pizza/i, "🍕"],
  [/festa|aniversario|aniversário|comemoracao|comemoração|encomenda/i, "🎉"],
  [/promocao|promoção|oferta|desconto|combo/i, "🔥"],
  [/novo|novidade|lancamento|lançamento/i, "✨"],
  [/bolo|bolos|caseiro|caseiros|recheado|recheados|simples|vovo|vovó|vovos|vovós/i, "🎂"],
  [/milho|fuba|fubá|pamonha|canjica/i, "🌽"],
];

export function emojiDaCategoria(nome: string): string {
  const texto = nome.trim();
  for (const [padrao, emoji] of REGRAS) {
    if (padrao.test(texto)) return emoji;
  }
  return "🍰";
}
