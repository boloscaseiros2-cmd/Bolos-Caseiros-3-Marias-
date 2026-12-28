// Testes da lógica pura de horário/status e da validação da edição
// inline (fase A), sem subir servidor: copia os módulos TS para uma
// pasta temporária trocando o alias "@/..." por caminho relativo e
// importa com o strip-types do Node. Rode: node scripts/testar-horario-loja.mjs
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const raiz = fileURLToPath(new URL("..", import.meta.url));
const tmp = mkdtempSync(join(tmpdir(), "teste-loja-"));
function copiar(origem, destino, trocas = []) {
  let s = readFileSync(join(raiz, origem), "utf8");
  for (const [de, para] of trocas) s = s.split(de).join(para);
  writeFileSync(join(tmp, destino), s);
}
copiar("src/config/loja.ts", "loja.ts");
copiar("src/lib/loja-horario.ts", "loja-horario.ts", [
  ['from "@/config/loja"', 'from "./loja.ts"'],
]);
copiar("src/lib/fetch-timeout.ts", "fetch-timeout.ts");
copiar("src/lib/conta-servidor.ts", "conta-servidor.ts", [
  ['from "@/lib/fetch-timeout"', 'from "./fetch-timeout.ts"'],
]);

const h = await import(pathToFileURL(join(tmp, "loja-horario.ts")).href);
const conta = await import(pathToFileURL(join(tmp, "conta-servidor.ts")).href);

let falhas = 0;
function confere(nome, condicao, detalhe = "") {
  if (condicao) {
    console.log(`ok - ${nome}`);
  } else {
    falhas += 1;
    console.error(`FALHOU - ${nome} ${detalhe}`);
  }
}

// Validação do formulário de edição
const valido = {
  abertura: "09:00", fechamento: "19:00", diasSemana: [3, 1, 2],
  modo: "automatico", mensagemFechada: "  Voltamos já. ",
};
const okValido = h.validarConfigLojaAdmin(valido);
confere("config válida passa", okValido.ok === true);
confere(
  "dias ordenados e recado aparado",
  okValido.ok && okValido.config.diasSemana.join() === "1,2,3"
    && okValido.config.mensagemFechada === "Voltamos já."
    && okValido.config.forcarAberta === null
);
confere("horário inválido recusado",
  h.validarConfigLojaAdmin({ ...valido, abertura: "25:00" }).ok === false);
confere("horário sem minuto recusado",
  h.validarConfigLojaAdmin({ ...valido, fechamento: "19h" }).ok === false);
confere("abertura igual ao fechamento recusada",
  h.validarConfigLojaAdmin({ ...valido, fechamento: "09:00" }).ok === false);
confere("dia inválido recusado",
  h.validarConfigLojaAdmin({ ...valido, diasSemana: [1, 7] }).ok === false);
confere("dia repetido recusado",
  h.validarConfigLojaAdmin({ ...valido, diasSemana: [1, 1] }).ok === false);
confere("modo inválido recusado",
  h.validarConfigLojaAdmin({ ...valido, modo: "talvez" }).ok === false);
confere("automático sem dia recusado",
  h.validarConfigLojaAdmin({ ...valido, diasSemana: [] }).ok === false);
confere("forçada aberta sem dia aceita",
  h.validarConfigLojaAdmin({ ...valido, diasSemana: [], modo: "aberta" }).ok === true);
confere("recado com mais de 200 letras recusado",
  h.validarConfigLojaAdmin({ ...valido, mensagemFechada: "x".repeat(201) }).ok === false);

// Texto dos dias derivado
confere("dias [1,2,3] = segunda a quarta",
  h.diasTextoDeDias([1, 2, 3]) === "segunda a quarta");
confere("todos os dias", h.diasTextoDeDias([0, 1, 2, 3, 4, 5, 6]) === "todos os dias");
confere("dias soltos", h.diasTextoDeDias([1, 3, 5]) === "segunda, quarta e sexta");
confere("sexta a domingo (vira a semana)",
  h.diasTextoDeDias([5, 6, 0]) === "sexta a domingo");
confere("nenhum dia = texto vazio", h.diasTextoDeDias([]) === "");

// Status com config editada (fuso America/Sao_Paulo, UTC-3)
// 2026-12-28 é segunda; 15:00Z = 12:00 na loja.
const segundaMeioDia = new Date("2026-12-28T15:00:00Z");
// 2027-01-03 é domingo; 15:00Z = 12:00 na loja.
const domingoMeioDia = new Date("2027-01-03T15:00:00Z");
const automatica = {
  abertura: "09:00", fechamento: "19:00", diasSemana: [1, 2, 3],
  forcarAberta: null, mensagemFechada: "Recado de teste.",
};
const sSegunda = h.statusLojaAgora(segundaMeioDia, automatica);
confere("automática aberta seg 12:00", sSegunda.aberta === true);
confere("horário texto da config editada",
  sSegunda.horarioTexto === "segunda a quarta, 09:00–19:00", sSegunda.horarioTexto);
const sDomingo = h.statusLojaAgora(domingoMeioDia, automatica);
confere("automática fechada dom 12:00", sDomingo.aberta === false);
confere("próxima abertura na segunda 04/01 às 09:00",
  sDomingo.proximaAberturaTexto === "amanhã, segunda-feira, 04/01, às 09:00",
  String(sDomingo.proximaAberturaTexto));
confere("recado da config editada", sDomingo.mensagem === "Recado de teste.");
confere("forçada aberta no domingo",
  h.statusLojaAgora(domingoMeioDia, { ...automatica, forcarAberta: true }).aberta === true);
confere("forçada fechada na segunda",
  h.statusLojaAgora(segundaMeioDia, { ...automatica, forcarAberta: false }).aberta === false);
confere("sem config, comportamento do código (forçada aberta p/ testes)",
  h.statusLojaAgora(domingoMeioDia).aberta === true
    && h.statusLojaAgora(domingoMeioDia).horarioTexto === "segunda a quarta, 09:00–19:00");

// Admin por ADMIN_TELEFONES (só dígitos, com ou sem +55)
delete process.env.ADMIN_TELEFONES;
confere("sem ADMIN_TELEFONES ninguém é admin",
  conta.telefoneEhAdmin("11999999999") === false);
process.env.ADMIN_TELEFONES = "11999999999, 5511988887777";
confere("telefone da lista é admin", conta.telefoneEhAdmin("11999999999") === true);
confere("admin com +55 na lista casa sem DDI",
  conta.telefoneEhAdmin("11988887777") === true);
confere("telefone fora da lista não é admin",
  conta.telefoneEhAdmin("11977776666") === false);

if (falhas) {
  console.error(`\n${falhas} teste(s) falharam.`);
  process.exit(1);
}
console.log("\nTodos os testes passaram.");
