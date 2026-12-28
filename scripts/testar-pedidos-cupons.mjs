// Testes da validação pura de pedidos/cupons da loja (fase C), sem
// subir servidor: copia os módulos TS para uma pasta temporária
// trocando o alias "@/" por caminho relativo e importa com o
// strip-types do Node. Rode: node scripts/testar-pedidos-cupons.mjs
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const raiz = fileURLToPath(new URL("..", import.meta.url));
const tmp = mkdtempSync(join(tmpdir(), "teste-pedidos-cupons-"));
function copiar(origem, destino, trocas = []) {
  let s = readFileSync(join(raiz, origem), "utf8");
  for (const [de, para] of trocas) s = s.split(de).join(para);
  writeFileSync(join(tmp, destino), s);
}
copiar("src/lib/pedidos.ts", "pedidos.ts");
copiar("src/lib/loja-admin-validacao.ts", "loja-admin-validacao.ts", [
  ['from "@/lib/pedidos"', 'from "./pedidos.ts"'],
]);

const v = await import(pathToFileURL(join(tmp, "loja-admin-validacao.ts")).href);

let falhas = 0;
function confere(nome, condicao, detalhe = "") {
  if (condicao) {
    console.log(`ok - ${nome}`);
  } else {
    falhas += 1;
    console.error(`FALHOU - ${nome} ${detalhe}`);
  }
}

// --- Status do pedido -------------------------------------------------
const ID = "123e4567-e89b-12d3-a456-426614174000";
for (const status of v.STATUS_PEDIDO) {
  confere(`status ${status} passa`,
    v.validarMudancaStatus({ id: ID, status }).ok === true);
}
confere("status inválido recusado",
  v.validarMudancaStatus({ id: ID, status: "voando" }).ok === false);
confere("status vazio recusado",
  v.validarMudancaStatus({ id: ID, status: "" }).ok === false);
confere("status maiúsculo recusado (lista do banco é minúscula)",
  v.validarMudancaStatus({ id: ID, status: "APROVADO" }).ok === false);
confere("id vazio recusado",
  v.validarMudancaStatus({ id: "", status: "aprovado" }).ok === false);
confere("id com injeção recusado",
  v.validarMudancaStatus({ id: "1 or 1=1", status: "aprovado" }).ok === false);

// --- Cupom novo -------------------------------------------------------
const cupomOk = { codigo: "BOLO10", tipo: "porcentagem", valor: 10 };
confere("cupom porcentagem válido passa", v.validarCupomNovo(cupomOk).ok === true);
confere("cupom reais válido passa",
  v.validarCupomNovo({ codigo: "CINCO", tipo: "reais", valor: 5 }).ok === true);
confere("padrões: mínimo 0, sem limite, ativo",
  (() => { const r = v.validarCupomNovo(cupomOk);
    return r.ok && r.cupom.minimo === 0 && r.cupom.limiteUsos === null
      && r.cupom.ativo === true; })());
confere("porcentagem 100 passa",
  v.validarCupomNovo({ ...cupomOk, valor: 100 }).ok === true);
confere("porcentagem acima de 100 recusada",
  v.validarCupomNovo({ ...cupomOk, valor: 100.01 }).ok === false);
confere("valor zero recusado",
  v.validarCupomNovo({ ...cupomOk, valor: 0 }).ok === false);
confere("valor negativo recusado",
  v.validarCupomNovo({ ...cupomOk, valor: -5 }).ok === false);
confere("valor texto recusado",
  v.validarCupomNovo({ ...cupomOk, valor: "10" }).ok === false);
confere("valor com 3 casas recusado",
  v.validarCupomNovo({ ...cupomOk, valor: 10.999 }).ok === false);
confere("tipo inválido recusado",
  v.validarCupomNovo({ ...cupomOk, tipo: "frete" }).ok === false);
confere("código vazio recusado",
  v.validarCupomNovo({ ...cupomOk, codigo: "  " }).ok === false);
confere("código com espaço recusado",
  v.validarCupomNovo({ ...cupomOk, codigo: "BOLO 10" }).ok === false);
confere("código com % recusado (curinga do ilike)",
  v.validarCupomNovo({ ...cupomOk, codigo: "%" }).ok === false);
confere("código com 41 letras recusado",
  v.validarCupomNovo({ ...cupomOk, codigo: "A".repeat(41) }).ok === false);
confere("código com hífen e underline passa",
  v.validarCupomNovo({ ...cupomOk, codigo: "BOLO-10_x" }).ok === true);
confere("mínimo negativo recusado",
  v.validarCupomNovo({ ...cupomOk, minimo: -1 }).ok === false);
confere("mínimo válido passa",
  v.validarCupomNovo({ ...cupomOk, minimo: 30 }).ok === true);
confere("limite zero recusado",
  v.validarCupomNovo({ ...cupomOk, limiteUsos: 0 }).ok === false);
confere("limite quebrado recusado",
  v.validarCupomNovo({ ...cupomOk, limiteUsos: 2.5 }).ok === false);
confere("limite válido passa",
  v.validarCupomNovo({ ...cupomOk, limiteUsos: 50 }).ok === true);

// --- Editar cupom -----------------------------------------------------
confere("pausar passa", v.validarCupomEditado({ id: 1, ativo: false }).ok === true);
confere("reativar passa", v.validarCupomEditado({ id: 1, ativo: true }).ok === true);
confere("editar valor de porcentagem acima de 100 recusado",
  v.validarCupomEditado({ id: 1, valor: 150 }, "porcentagem").ok === false);
confere("editar valor de reais acima de 100 passa",
  v.validarCupomEditado({ id: 1, valor: 150 }, "reais").ok === true);
confere("tirar o limite (null) passa",
  (() => { const r = v.validarCupomEditado({ id: 1, limiteUsos: null });
    return r.ok && r.cupom.limiteUsos === null; })());
confere("edição sem campo nenhum recusada",
  v.validarCupomEditado({ id: 1 }).ok === false);
confere("id inválido recusado",
  v.validarCupomEditado({ id: "1", ativo: false }).ok === false);
confere("ativo texto recusado",
  v.validarCupomEditado({ id: 1, ativo: "sim" }).ok === false);

// --- Leitura defensiva ------------------------------------------------
const pedido = v.pedidoLojaDaLinha({
  id: ID, codigo: "PED-AB12CD", nome: "Maria", telefone: "11999999999",
  endereco: "Rua X, 10", observacoes: "Sem açúcar", modo_entrega: "entrega",
  forma_pagamento: "pix", cupom_codigo: "BOLO10", desconto: "3.50",
  subtotal: 35, taxa_entrega: 0, total: 31.5, status: "em_analise",
  itens: [{ nome: "Bolo de cenoura", quantidade: 2, preco: 17.5,
    montagem: ["Cobertura extra"], obs: "" }, { sem: "nome" }, "lixo"],
  comprovante_path: "pedidos/segredo.jpg",
  criado_em: "2026-12-28T10:00:00Z",
});
confere("pedido da linha lê os campos", pedido !== null
  && pedido.codigo === "PED-AB12CD" && pedido.total === 31.5
  && pedido.desconto === 3.5 && pedido.itens.length === 1
  && pedido.itens[0].quantidade === 2);
confere("comprovante vira só sim/não, sem caminho",
  pedido.comprovanteEnviado === true
  && !JSON.stringify(pedido).includes("segredo"));
confere("pedido sem id descartado", v.pedidoLojaDaLinha({ codigo: "X" }) === null);
confere("pedido lixo descartado", v.pedidoLojaDaLinha("lixo") === null);

const cupom = v.cupomLojaDaLinha({
  id: 7, codigo: "BOLO10", tipo: "porcentagem", valor: "10.00",
  minimo: 0, limite_usos: null, usos: 3, ativo: true,
});
confere("cupom da linha lê os campos", cupom !== null
  && cupom.id === 7 && cupom.valor === 10 && cupom.usos === 3
  && cupom.limiteUsos === null && cupom.ativo === true);
confere("cupom tipo estranho descartado",
  v.cupomLojaDaLinha({ id: 1, codigo: "X", tipo: "frete" }) === null);

if (falhas > 0) {
  console.error(`\n${falhas} teste(s) falharam.`);
  process.exit(1);
}
console.log("\nTodos os testes de pedidos/cupons passaram.");
