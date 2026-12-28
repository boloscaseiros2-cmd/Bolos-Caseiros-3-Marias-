import { headers } from "next/headers";
import {
  clienteDaRequisicao, type ClienteConta,
} from "@/lib/conta-servidor";
import { jsonApi } from "@/lib/servidor-seguranca";

// Guarda da edição inline (fases A e B): só a dona, sessão válida +
// telefone em ADMIN_TELEFONES, conferidos no servidor em toda chamada
// — botão Editar escondido no navegador não é a proteção. Sem sessão
// ou sem ser admin, recusa sem devolver dado nenhum da edição.

export const EDICAO_NAO_LIBERADA = "A edição ainda não está liberada nesta loja.";

export type ExigenciaAdmin =
  | { ok: true; cliente: ClienteConta }
  | { ok: false; resposta: Response };

export async function exigirAdmin(req: Request): Promise<ExigenciaAdmin> {
  const cliente = await clienteDaRequisicao(req).catch(() => null);
  if (!cliente) {
    return {
      ok: false,
      resposta: jsonApi(
        { ok: false, erro: "Entre na sua conta para editar a loja." },
        { status: 401 }
      ),
    };
  }
  if (!cliente.admin) {
    return {
      ok: false,
      resposta: jsonApi(
        { ok: false, erro: "Esta conta não pode editar a loja." },
        { status: 403 }
      ),
    };
  }
  return { ok: true, cliente };
}

// Cliente logado da página (server component): lê o cookie da
// requisição atual. É o que faz a admin ver produto pausado com selo
// no cardápio enquanto o cliente nem fica sabendo que ele existe.
export async function clienteDaPagina(): Promise<ClienteConta | null> {
  try {
    const cabecalhos = await headers();
    const req = new Request("http://interno/", { headers: cabecalhos });
    return await clienteDaRequisicao(req).catch(() => null);
  } catch {
    return null;
  }
}

export async function ehAdminDaPagina(): Promise<boolean> {
  const cliente = await clienteDaPagina();
  return cliente?.admin === true;
}
