# Bolos Caseiros 3 Marias — site de cardápio e pedidos

Site de cardápio com pedidos pelo celular da **Bolos Caseiros 3 Marias**
(Vila Ré, São Paulo/SP): entrada animada, cardápio completo, busca,
carrinho, finalização com Pix, conta do cliente, avaliações e envio do
pedido pelo WhatsApp. Sem painel administrativo, de propósito: catálogo,
horários e dados da loja vivem no código; pedidos e cupons ficam no
Supabase, acompanhados direto por lá.

Catálogo fiel ao cardápio fonte coletado em 28/12/2026: **21 produtos em
4 categorias** (Sobremesas da Vovó; Bolos recheados das vovós três
Marias; Bolos Simples das Vovós três Marias; Bebidas), com preços e
descrições sem nada inventado.

## Onde fica cada coisa

- `src/config/loja.ts` — dados da loja: nome, slogan, logo, cores,
  WhatsApp, Pix, endereço, horários (segunda a quarta, 09:00–19:00),
  pedido mínimo. É o arquivo principal.
- `src/data/catalogo.ts` — categorias e os 21 produtos (nome, preço,
  descrição e campo `foto` de cada um).
- `src/data/adicionais.ts` — sabores, tamanhos Pequeno/Grande e opções
  com preço (grupos obrigatórios/opcionais de cada produto).
- `public/fotos/` — fotos dos produtos (`01-...` a `21-...`), ligadas
  pelo campo `foto` do catálogo.
- `public/logo.svg` — logo provisória em SVG, até a loja mandar a real.
- `.env.example` — variáveis de ambiente (só nomes e placeholders).
- `supabase/` — SQL do banco; rodar **na ordem numérica** no SQL Editor
  do Supabase (arquivo completo, um por vez).
- `docs/ANIMACOES.md` — animações numeradas de 1 a 18, removíveis uma a
  uma pelo número.

## Como rodar

```bash
npm install
npm run dev
```

Sem variáveis reais de Supabase o cardápio abre normalmente; conta,
avaliações e registro de pedido degradam sem mensagem técnica.

## Pendências (dependem da loja)

- **Chave Pix** — ainda não fornecida; preencher em `src/config/loja.ts`
  (`pix.tipoChave`, `pix.chave`, `pix.recebedor`). Não inventar.
- **Logo real** — a atual é provisória; substituir `public/logo.svg`.
- **Tamanhos do Pudim de Leite Condensado** — a fonte diz "a partir de
  R$ 35,90 (com opções de tamanho)" sem os preços dos tamanhos;
  cadastrado a R$ 35,90 sem grupo de tamanho (ver comentário em
  `src/data/catalogo.ts`).
- **Fotos geradas** — os produtos 11 e 13 a 20 usam imagem
  gerada/genérica (sem foto baixável na fonte); trocar pelas fotos
  reais quando a loja enviar, mantendo os nomes dos arquivos.
- Instagram e e-mail da loja não foram fornecidos (campos vazios na
  config, links escondidos).

## Regras da base

- Mobile primeiro, resposta visível ao toque.
- Sem emojis caindo, sem revelação de produtos ao rolar (catálogo
  inteiro carregado ao abrir), sem transição lenta de página.
- Nunca inventar produto, preço ou dado: sem confirmação, registra a
  pendência.
- Nenhuma mensagem técnica para o cliente.
