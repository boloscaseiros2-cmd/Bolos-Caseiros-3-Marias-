import { redirect } from "next/navigation";

// Não há página de contato nesta base: o contato com a loja é pelo
// WhatsApp ("Chamar no WhatsApp" no menu). /contato cai na página
// inicial, sem erro feio. Não há formulário nem e-mail de contato.
export default function Contato() {
  redirect("/");
}
