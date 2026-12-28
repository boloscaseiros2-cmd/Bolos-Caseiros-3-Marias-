import { fetchComTimeout, TIMEOUT_ESCRITA_MS } from "@/lib/fetch-timeout";
import { loja } from "@/config/loja";

// Integração com o Brevo — SOMENTE servidor. A API key nunca vai ao navegador.
// Implementa o fluxo comprovadamente necessário: comunicação de formulário de contato.

export type ResultadoEnvio =
  | { estado: "nao_configurado" }
  | { estado: "aceito"; id?: string }
  | { estado: "falha"; detalhe: string };

const BREVO_ENDPOINT = "https://api.brevo.com/v3/smtp/email";

export async function enviarEmailTransacional(dados: {
  assunto: string;
  html: string;
  texto: string;
  responderPara?: string;
  destinatario: { email: string; nome?: string };
}): Promise<ResultadoEnvio> {
  const apiKey = process.env.BREVO_API_KEY;
  const remetenteEmail = process.env.BREVO_SENDER_EMAIL;
  const remetenteNome = process.env.BREVO_SENDER_NAME ?? loja.nome;

  if (!apiKey || !remetenteEmail) return { estado: "nao_configurado" };

  try {
    const resposta = await fetchComTimeout(BREVO_ENDPOINT, {
      method: "POST",
      headers: {
        "api-key": apiKey,
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify({
        sender: { email: remetenteEmail, name: remetenteNome },
        to: [dados.destinatario],
        subject: dados.assunto,
        htmlContent: dados.html,
        textContent: dados.texto,
        ...(dados.responderPara ? { replyTo: { email: dados.responderPara } } : {}),
      }),
    }, TIMEOUT_ESCRITA_MS);

    if (!resposta.ok) {
      const corpo = await resposta.text();
      return { estado: "falha", detalhe: `HTTP ${resposta.status}: ${corpo.slice(0, 300)}` };
    }
    const json = (await resposta.json().catch(() => ({}))) as { messageId?: string };
    // "aceito" = o serviço aceitou a requisição. NÃO significa entregue.
    return { estado: "aceito", id: json.messageId };
  } catch (e) {
    return { estado: "falha", detalhe: e instanceof Error ? e.message : "erro desconhecido" };
  }
}
