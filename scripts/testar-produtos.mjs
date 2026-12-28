// Testes da validação pura de produto (fase B), sem subir servidor:
// copia os módulos TS para uma pasta temporária trocando o alias
// "@/..." por caminho relativo e importa com o strip-types do Node.
// Rode: node scripts/testar-produtos.mjs
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const raiz = fileURLToPath(new URL("..", import.meta.url));
const tmp = mkdtempSync(join(tmpdir(), "teste-produtos-"));
function copiar(origem, destino, trocas = []) {
  let s = readFileSync(join(raiz, origem), "utf8");
  for (const [de, para] of trocas) s = s.split(de).join(para);
  writeFileSync(join(tmp, destino), s);
}
copiar("src/data/adicionais.ts", "adicionais.ts");
copiar("src/data/catalogo.ts", "catalogo.ts", [
  ['from "@/data/adicionais"', 'from "./adicionais.ts"'],
]);
copiar("src/lib/produto-validacao.ts", "produto-validacao.ts", [
  ['from "@/data/catalogo"', 'from "./catalogo.ts"'],
  ['from "@/data/adicionais"', 'from "./adicionais.ts"'],
]);

const v = await import(pathToFileURL(join(tmp, "produto-validacao.ts")).href);
const { PRODUTOS, buscarEm } = await import(pathToFileURL(join(tmp, "catalogo.ts")).href);
const { gruposDe } = await import(pathToFileURL(join(tmp, "adicionais.ts")).href);

let falhas = 0;
function confere(nome, condicao, detalhe = "") {
  if (condicao) {
    console.log(`ok - ${nome}`);
  } else {
    falhas += 1;
    console.error(`FALHOU - ${nome} ${detalhe}`);
  }
}

const valido = {
  slug: "bolo-de-cenoura",
  nome: "Bolo de cenoura",
  categoria: "bolos-simples",
  preco: 24.9,
  observacao: "Bolo caseiro de cenoura.",
  pausado: false,
};
confere("produto válido passa", v.validarProdutoAdmin(valido).ok === true);
confere("preço null = a confirmar passa",
  v.validarProdutoAdmin({ ...valido, preco: null }).ok === true);
confere("preço zero passa", v.validarProdutoAdmin({ ...valido, preco: 0 }).ok === true);
confere("preço negativo recusado",
  v.validarProdutoAdmin({ ...valido, preco: -1 }).ok === false);
confere("preço acima do teto recusado",
  v.validarProdutoAdmin({ ...valido, preco: 100000.01 }).ok === false);
confere("preço com 3 casas recusado",
  v.validarProdutoAdmin({ ...valido, preco: 10.999 }).ok === false);
confere("preço texto recusado",
  v.validarProdutoAdmin({ ...valido, preco: "24,90" }).ok === false);
confere("categoria inexistente recusada",
  v.validarProdutoAdmin({ ...valido, categoria: "lanches" }).ok === false);
confere("nome curto recusado",
  v.validarProdutoAdmin({ ...valido, nome: "B" }).ok === false);
confere("nome longo recusado",
  v.validarProdutoAdmin({ ...valido, nome: "x".repeat(121) }).ok === false);
confere("descrição longa recusada",
  v.validarProdutoAdmin({ ...valido, observacao: "x".repeat(501) }).ok === false);
confere("pausado não-booleano recusado",
  v.validarProdutoAdmin({ ...valido, pausado: "sim" }).ok === false);
confere("slug inválido recusado",
  v.validarProdutoAdmin({ ...valido, slug: "Bolo de Cenoura!" }).ok === false);
const novo = v.validarProdutoAdmin({ ...valido, slug: null, nome: "Bolo de fubá cremoso" });
confere("produto novo sem slug passa", novo.ok === true && novo.produto.slug === null);
confere("grupos no corpo são ignorados na validação",
  v.validarProdutoAdmin({ ...valido, grupos: [{ id: "x" }] }).ok === true);

// Slug novo a partir do nome, único sem sobrescrever ninguém.
confere("slug sem acento", v.slugDeNome("Bolo de fubá com queijo") === "bolo-de-fuba-com-queijo");
confere("slug de nome só símbolos", v.slugDeNome("!!!") === "produto");
confere("slug único ganha sufixo",
  v.slugUnico("Bolo de cenoura", ["bolo-de-cenoura"]) === "bolo-de-cenoura-2");
confere("slug único pula ocupados",
  v.slugUnico("Bolo de cenoura", ["bolo-de-cenoura", "bolo-de-cenoura-2"]) === "bolo-de-cenoura-3");
confere("slug livre fica igual",
  v.slugUnico("Bolo novo", ["bolo-de-cenoura"]) === "bolo-novo");

// Linha do banco -> produto (numeric texto, grupos, pausado).
const linha = v.produtoDaLinha({
  slug: "brigadeiro-com-brigadeiro",
  nome: "Brigadeiro com brigadeiro",
  categoria: "bolos-recheados",
  preco: "59.90",
  observacao: "Bolo de chocolate.",
  pendente: false,
  foto: "/fotos/06-brigadeiro-com-brigadeiro.jpg",
  pausado: true,
  grupos: gruposDe("brigadeiro-com-brigadeiro", "bolos-recheados"),
});
confere("linha do banco vira produto", linha !== null && linha.preco === 59.9);
confere("grupos do banco preservados",
  linha?.grupos?.[0]?.definePreco === true && linha.grupos[0].opcoes.length === 2);
confere("pausado fora do público",
  linha !== null && v.produtosPublicos([linha]).length === 0);
confere("linha com categoria estranha descartada",
  v.produtoDaLinha({ ...linha, categoria: "lanches" }) === null);
confere("foto javascript: descartada",
  v.produtoDaLinha({ slug: "x-1", nome: "Xx", categoria: "bebidas", preco: 1, foto: "javascript:alert(1)" })?.foto === null);
confere("preço null vira pendente",
  v.produtoDaLinha({ slug: "x-1", nome: "Xx", categoria: "bebidas", preco: null })?.pendente === true);

// Grupos estranhos do jsonb não quebram nem inventam preço.
const grupos = v.sanitizarGrupos([
  { id: "tamanho", titulo: "Tamanho", min: 5, max: 9, definePreco: true,
    opcoes: [{ nome: "P" }, { nome: "G", preco: 10 }] },
  { id: "tamanho", titulo: "Repetido", min: 0, max: 1, opcoes: [{ nome: "A" }] },
  "lixo",
  { id: "sabor", titulo: "Sabor", min: 0, max: 1, opcoes: [{ nome: "Coco", preco: -3 }] },
]);
confere("grupo repetido/lixo fora", grupos.length === 2);
confere("definePreco sem preço em tudo cai",
  grupos[0].definePreco === undefined && grupos[0].max === 2 && grupos[0].min === 2);
confere("preço de opção inválido vira grátis",
  grupos[1].opcoes[0].preco === undefined);

// Busca numa lista qualquer (banco) com a mesma pontuação do código.
const achados = buscarEm(PRODUTOS, "bolo cenoura");
confere("buscarEm acha bolos de cenoura",
  achados.length >= 2 && achados.every((p) => /cenoura/i.test(p.nome)));
confere("buscarEm termo vazio", buscarEm(PRODUTOS, "  ").length === 0);

if (falhas) {
  console.error(`\n${falhas} teste(s) falharam.`);
  process.exit(1);
}
console.log("\nTodos os testes passaram.");
