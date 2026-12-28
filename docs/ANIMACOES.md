# Animações — lista numerada (1 a 20)

Todas pensadas primeiro para celular: resposta rápida ao toque, sem
atrasar a navegação, sem emojis caindo e desligadas quando o aparelho
pede "reduzir movimento" (`prefers-reduced-motion`).

Sem revelação ao rolar: todos os produtos já estão carregados e
visíveis assim que a página abre, nada aparece aos poucos ao descer.
Sem transição lenta de troca de página.

Cada animação é marcada no código pelo número. Para remover uma, basta
apagar o bloco indicado. Remover uma não afeta as outras.

O CSS principal fica em `src/app/redesign.css` e o da entrada em
`src/app/entrada.css`.

## 1. Card responde ao toque
Ao pressionar um card de produto, ele encolhe, ganha borda/anel da cor
principal e a foto dá um zoom suave; ao soltar, volta.
Remover: bloco `/* 1. Card ... */` em `src/app/redesign.css`.

## 2. Pílula desliza entre categorias
A pílula da cor principal desliza até a categoria tocada, com leve
elasticidade, e acompanha a seção visível ao rolar a página.
Remover: bloco `/* 2. Pílula ... */` em `src/app/redesign.css` e a
criação do elemento `.trilho-pilula` em `src/components/Interacoes.tsx`.

## 3. Botão Adicionar pulsa e confirma
O botão encolhe ao tocar, volta com pulso e anel de luz, mostra
"✓ Adicionado!" por cerca de 1,4 s e o item voa para a sacola.
Remover: bloco `/* 3. Botão Adicionar ... */` em `src/app/redesign.css`
e a classe `adicionou` em `src/components/MontarItem.tsx`.

## 4. Emojis/frutas na entrada — REMOVIDA (não reativar)
Nenhum emoji descendo na entrada: ficam só logo, nome, slogan, imagem
da config e o botão "Ver cardápio" (`src/components/Entrada.tsx`).

## 5. Sacola balança quando item entra
Ao adicionar, o ícone da sacola balança curto e o número de itens
pulsa uma vez.
Remover: bloco `/* 5. Sacola balança ... */` em `src/app/redesign.css`
e a classe `sacola-balanca` em `src/components/Cabecalho.tsx`.

## 6. Foto do produto cresce ao abrir
Continuidade do card para a página do produto (view-transition
compartilhada, ~340 ms), sem atrasar a navegação.
Remover: bloco `/* 6. Foto do produto cresce ... */` em
`src/app/redesign.css` (regras `::view-transition-*`).

## 7. Check do complemento marcado
Ao marcar um complemento, a caixinha fica na cor principal, o check se
desenha e a linha acende; encolhe ao toque.
Remover: bloco `/* 7. Complemento marcado ... */` em
`src/app/redesign.css` e o elemento `.opcao-check` em
`src/components/MontarItem.tsx`.

## 8. Barra do mínimo — REMOVIDA (não reativar sem pedir)
Sem barra nem texto "Entrega liberada" no carrinho. A regra do pedido
mínimo para entrega (config) continua valendo no checkout/servidor.

## 9. Confete discreto do cupom
Ao aplicar um cupom válido, bolinhas sobem do campo em sequência curta,
uma vez só.
Remover: bloco `/* 9. Cupom aplicado ... */` em `src/app/redesign.css`
e o elemento `.cupom-confete` em `src/components/Checkout.tsx`.

## 10. Luz da loja aberta/fechada
Pontinho pulsa devagar quando a loja está aberta; cinza e parado
quando fechada.
Remover: bloco `/* 10. Loja aberta ... */` em `src/app/redesign.css`.

## 11. Arrastar para remover item do carrinho
Deslizar o item para a esquerda revela o botão Remover; soltar antes
do ponto faz o item voltar ao lugar.
Remover: bloco `/* 11. Arrastar item ... */` em `src/app/redesign.css`
e a lógica de arrasto (`.item-arrastavel`) em
`src/components/Carrinho.tsx`.

## 12. Quantidade rolando como contador
O número da quantidade rola ao tocar +/−, na página do produto e no
carrinho.
Remover: bloco `/* 12. Quantidade ... */` em `src/app/redesign.css` e
a classe `qtd-rola` em `src/components/MontarItem.tsx` e
`src/components/Carrinho.tsx`.

## 13. Busca: lupa vira X
Ao abrir a busca, a lupa gira e o campo expande suave; ao fechar,
mostra o X.
Remover: bloco `/* 13. Busca ... */` em `src/app/redesign.css` e as
classes `busca-icone`/`busca-icone-x` em
`src/components/BuscaInline.tsx`.

## 14. Fio de luz na categoria ativa
Um sublinhado de luz escorre embaixo da categoria ativa, além da
pílula da animação 2.
Remover: bloco `/* 14. Categoria ativa ... */` em
`src/app/redesign.css`.

## 15. Brilho no botão finalizar
Um brilho suave atravessa "Finalizar pedido"/"Enviar pedido" a cada
~3,6 s; para quando a loja está fechada.
Remover: bloco `/* 15. Botão finalizar ... */` em
`src/app/redesign.css` e a classe `botao-finalizar-brilho` em
`src/components/Carrinho.tsx` e `src/components/Checkout.tsx`.

## 16. Check do pedido enviado
Ao confirmar o pedido, um círculo se desenha e o check aparece dentro,
uma vez só.
Remover: bloco `/* 16. Pedido enviado ... */` em
`src/app/redesign.css` e o elemento `.pedido-enviado-check` em
`src/components/Checkout.tsx`.

## 17. Logo respira na entrada
Na tela de entrada, a logo cresce e volta bem devagar.
Remover: bloco `/* 17. Logo respira ... */` em `src/app/redesign.css`
(keyframes `logo-respira`).

## 18. Ícone do carrinho enche conforme adiciona
O nível da cor principal sobe dentro do atalho da sacola conforme a
quantidade de itens.
Remover: bloco `/* 18. Ícone do carrinho ... */` em
`src/app/redesign.css` e a variável `--nivel-carrinho` em
`src/components/Cabecalho.tsx`.

## 19. Vídeo do bolo na entrada (montagem + tampa) — APOSENTADA
Substituída pela 20 em 28/12/2026. Os vídeos `entrada-montagem.mp4` e
`entrada-tampa.mp4` saíram do código e do mapa embutido; não reativar
sem pedir.

## 20. Vídeo só do bolo na entrada + voo + cadastro uma vez
Ao carregar (uma vez por sessão, só na página inicial): só o bolo
no vídeo (sem logo nem texto na cena; câmera se aproximando com
giro leve, automático, sem som),
botão "Ver cardápio" visível desde o início e cardápio já carregado
por baixo, sem delay.
Fonte do vídeo: primeiro `/fotos/animacao-entrada.mp4` (arquivo que o
dono sobe pelo GitHub em `public/fotos/` com esse nome exato); se der
erro/404, cai automaticamente para a cópia embutida
`/videos/animacao-entrada.mp4` (base64 em `src/data/videos.ts`,
gerado por `scripts/gerar-videos.mjs` a partir de `public/videos/`,
servido pela rota `src/app/videos/[arquivo]/route.ts`). Se as duas
falharem, fica foto de reserva + botão, sem tela travada.
Fim da animação (vídeo termina, clique em "Ver cardápio" ou toque na
tela): o bolo minimiza devagar e voa para o atalho do carrinho (~1,4 s, FLIP com posições
reais). Destino: clique vai para o cardápio; se o vídeo terminar
sozinho sem clique, na primeira visita (sem conta/logado e sem já ter
passado por isso, `localStorage`) vai automaticamente para
`/cadastro` — uma única vez; depois disso, sempre cardápio.
Sem vídeo com `prefers-reduced-motion` (entrada direta pelo botão).
Remover: voltar `src/components/Entrada.tsx` para a versão só com foto
(remover o `<video>` e o voo), simplificar `src/components/Abertura.tsx`
(sem destino cadastro), apagar o bloco `/* 20. Vídeo do bolo ... */` em
`src/app/entrada.css` e, se quiser, `src/data/videos.ts`,
`src/app/videos/`, `public/videos/` e `scripts/gerar-videos.mjs`.

## 21. Borda LED do hero respirando
O brilho da borda do hero alterna devagar entre vermelho e dourado.
Remover: bloco `/* 21. Borda LED ... */` em `src/app/redesign.css`
(keyframes `led-hero` e a animação no `.hero`).

## 22. Fio de luz da categoria correndo
O fio embaixo do título de cada categoria corre em gradiente
vermelho→dourado.
Remover: bloco `/* 22. Fio de luz ... */` em `src/app/redesign.css`
(keyframes `fio-led`).

## 23. Brilho LED do botão principal respirando
O brilho vermelho/dourado do botão principal pulsa devagar (para
quando o botão está desabilitado).
Remover: bloco `/* 23. Brilho LED ... */` em `src/app/redesign.css`
(keyframes `led-botao`).
