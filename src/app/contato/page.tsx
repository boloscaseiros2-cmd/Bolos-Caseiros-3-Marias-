import { redirect } from "next/navigation";

// Não há página de contato nesta base: o contato com a loja é pelo
// WhatsApp ("Chamar no WhatsApp" no menu). /contato cai na página
// inicial, sem erro feio. (A rota /api/contato continua existindo
// para quem quiser ligar um formulário depois.)
export default function Contato() {
  redirect("/");
}
