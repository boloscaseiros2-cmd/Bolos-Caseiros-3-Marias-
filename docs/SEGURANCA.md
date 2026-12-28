# Segurança — Bolos Caseiros 3 Marias

Conferido contra os 10 testes do vídeo (28/12/2026). Sem painel:
`/admin` não existe (404). A edição é inline, dentro da própria loja,
só para a dona logada com telefone em `ADMIN_TELEFONES`.

1. **Página de admin aberta** — não há `/admin`. As rotas
   `/api/admin/*` exigem sessão válida + telefone em
   `ADMIN_TELEFONES`, conferidos no servidor em toda chamada
   (`src/lib/admin-servidor.ts`), com limite de taxa. Sem sessão:
   401; logado sem ser admin: 403, sem devolver dado nenhum.
2. **Trocar número/id e ver pedido de outro (IDOR)** — pedidos,
   endereços e avaliação só saem filtrados pelo dono da sessão
   (`usuario_id` do cookie assinado), nunca por id/telefone digitado.
   Endereço lembrado sem conta fica só no aparelho e aparece
   mascarado. Ids são UUID; o código curto do pedido é aleatório.
3. **Chave aparecendo no código** — nenhum segredo no repositório.
   `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_TELEFONES` e
   `RATE_LIMIT_SECRET` só no servidor, nunca `NEXT_PUBLIC_`. Públicos
   são só `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   (protegida por RLS) e `NEXT_PUBLIC_SITE_URL`. `.env.example` tem só
   valores fictícios.
4. **Mudar preço antes de pagar** — nome, preço, opções, desconto,
   mínimo e total são recalculados no servidor do catálogo
   (banco com fallback do código, `src/lib/preco.ts`); do navegador
   só vêm slug, opções e quantidade. Loja aberta/fechada também é
   conferida no servidor ao finalizar.
5. **Quantidade negativa/zero/absurda** — servidor recusa fora de
   1–99 por item e acima de 50 itens (400, sem corrigir em silêncio);
   no celular os campos de quantidade travam em 99.
6. **Cupom sem limite** — limite total (`limite_usos`) e limite por
   cliente (`limite_por_cliente`, SQL 009: mesmo número de celular,
   guardado só como hash) conferidos no consumo atômico no banco;
   conferir cupom não consome uso. Tentativa de conferir tem limite
   de taxa por IP e por código. A loja define os limites no Supabase
   (Table Editor > cupons); `null` = sem aquele limite.
7. **Senha sem limite de tentativa** — login e cadastro têm limite
   de taxa por IP e por número de celular (trocar de IP não zera).
   Senha só como hash scrypt; número sem conta e senha errada têm a
   mesma resposta e tempo parecido. Sessão em cookie httpOnly
   assinado, `SameSite=Lax`, `Secure` em produção.
8. **IA que obedece o cliente** — não há chatbot nem IA lendo o
   pedido. Observação é texto para a loja ler, nunca instrução
   executada; o servidor limpa caracteres de controle e `< >` de
   nome, observação, endereço e comentário.
9. **Código no campo de nome (XSS)** — React escapa tudo que exibe;
   não há `dangerouslySetInnerHTML` com dado do usuário (só o script
   fixo da intro no layout). Servidor valida tamanho e limpa
   `< >`/controle dos textos livres. CSP e cabeçalhos de segurança
   em `next.config.mjs`.
10. **Comando na busca (SQL injection)** — a busca roda no aparelho
    sobre o catálogo já carregado, com termo limitado a 80
    caracteres; não vai para o banco. No servidor, as consultas ao
    Supabase são parametrizadas (PostgREST) e o `ilike` do cupom tem
    curingas escapados (`%`/`_` não casam com outro cupom).

## Base que continua valendo

- **Conta do cliente**: só nome, telefone e senha (sem e-mail, sem
  SMS, sem código), com aceite dos Termos/Privacidade no cadastro.
  Telefone brasileiro validado e único. A tabela `clientes` só é
  acessada pelo servidor (service_role), RLS ligado sem policy para
  o navegador. Comprar pelo WhatsApp não exige conta.
- **Pedidos**: inserção só pela rota do servidor; idempotência evita
  pedido duplicado em retry. Comprovante do Pix em bucket privado,
  tipo conferido por magic bytes, metadados removidos, hash gravado.
- **Avaliações**: leitura pública só de nome/nota/comentário, sem
  `usuario_id`; escrever só logado e após pedido finalizado. Sem
  avaliação real, a seção some — nada de avaliação inventada.
- **Endereços salvos**: só pelo servidor, filtrados pelo dono.
- **Limite de taxa** compartilhado entre instâncias
  (`registrar_tentativa`, SQL 006), IP e identificador só como HMAC;
  antes do SQL, cai para memória da instância sem quebrar a rota.
- **Origem/CSRF**: POST de outro site é recusado nas rotas `/api`.
- **Sem rastreadores**: sem analytics, pixel ou publicidade; só
  cookie de conta e dados locais do próprio site (ver `/cookies`).
- **Sem mensagem técnica para o cliente**: erro interno vira texto
  amigável; detalhe fica no servidor.

Quem tiver acesso ao projeto Supabase administra pedidos/cupons por
lá — proteja essa conta (senha forte e verificação em duas etapas) e
as variáveis da Vercel.
