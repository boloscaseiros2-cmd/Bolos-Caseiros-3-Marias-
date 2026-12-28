# Animações — lista numerada (1 a 43)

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
Loja aberta: selo "Aberto" verde, com o pontinho verde piscando.
Loja fechada: pontinho cinza e parado.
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

## 20. Vídeo do bolo de pote na entrada — REMOVIDA (não reativar)
Removida em 28/12/2026 a pedido do Gustavo ("esqueça essa intro
animada"), substituída pela 35 (intro de carregamento temática).
A intro não toca mais vídeo nem pede `animacao-entrada.mp4`; a rota
`/videos/` e `src/data/videos.ts` ficaram no código, sem uso na
abertura. Não reativar sem pedir.

## 21. Borda LED do hero respirando
O brilho da borda do hero alterna devagar entre caramelo e dourado
creme, nas cores da logo (marrom chocolate, caramelo do bolo e creme
dourado do fundo da arte — paleta só do quadradinho da logo, o resto
do site mantém as cores de antes).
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

## 24. Scroll que enche
Barra fina vermelho→dourado no topo da tela enche conforme a página rola.
Onde: todas as páginas. Remover: bloco `/* 24. Scroll que enche */` em
`src/app/redesign.css` e o trecho 24 em `src/components/Interacoes.tsx`.

## 25. Texto que se decifra
O título da loja no hero resolve letra a letra ao abrir (uma vez, rápido).
Onde: hero da página inicial. Remover: trecho 25 em
`src/components/Interacoes.tsx`.

## 26. Modo lanterna
Luz quente segue o dedo/mouse dentro do hero.
Onde: hero da página inicial. Remover: bloco `/* 26. Modo lanterna */`
em `src/app/redesign.css` e o trecho 26 em `src/components/Interacoes.tsx`.

## 27. Tema que escorre — REMOVIDA (não reativar)
Era a calda de chocolate na base do hero: cinco círculos marrons de
tamanhos diferentes que, no celular, pareciam coco/chocolate
flutuando perto da barra de pesquisa. Gustavo mandou remover em
28/12/2026; CSS, keyframes e a criação do elemento foram apagados.

## 28. Carrossel com profundidade — REMOVIDA (substituída pelo leque 36)
Era a vitrine "Destaques" deslizando com o centro crescendo e os
lados girando em 3D. Saiu em 28/12/2026 para o leque de fotos (36)
ocupar a mesma seção, sem os dois disputando os Destaques.

## 29. Paralaxe 3D nos cards
O card do produto inclina levemente para o ponto do toque.
Reaproveitada também no cartão central do leque de fotos (36):
inclinação leve seguindo o dedo ao tocar/arrastar sobre ele,
voltando suave ao soltar, sem deformar foto nem texto.
Onde: cards do catálogo e cartão central do leque. Remover: bloco
`/* 29. Paralaxe 3D */` em `src/app/redesign.css`, o trecho 29 em
`src/components/Interacoes.tsx` e a inclinação em
`src/components/DestaquesLeque.tsx`.

## 30. Pilha de avisos
Ao adicionar ao carrinho, avisos empilham no canto inferior
("produto no carrinho — ver", toque abre o carrinho, somem sozinhos).
Onde: página do produto. Remover: bloco `/* 30. Pilha de avisos */` em
`src/app/redesign.css` e o trecho 30 em `src/components/Interacoes.tsx`.

## 31. Check que se desenha
O ✓ do botão "Adicionado!" se desenha traço a traço.
Onde: botão Adicionar da página do produto. Remover: bloco
`/* 31. Check que se desenha */` em `src/app/redesign.css` e o SVG
`.check-desenha` em `src/components/MontarItem.tsx`.

## 32. Arrastar com peso
Arrastar item do carrinho para revelar Remover: além do limite o item
resiste (anda 35% do dedo) e volta com encaixe elástico.
Onde: itens do carrinho. Remover: bloco `/* 32. Arrastar com peso */`
em `src/app/redesign.css` e a resistência no `onPointerMove` de
`src/components/Carrinho.tsx`.

## 33. Excluir com dobra
Ao remover o item de vez, ele dobra e colapsa antes de sair.
Onde: itens do carrinho. Remover: bloco `/* 33. Excluir com dobra */`
em `src/app/redesign.css` e `dobrarERemover` em
`src/components/Carrinho.tsx`.

## 34. Botão venom
O botão do WhatsApp vira bolha orgânica ao tocar/segurar.
Onde: botão flutuante do WhatsApp. Remover: bloco
`/* 34. Botão venom */` em `src/app/redesign.css`.

## 35. Intro de carregamento — bolo de pote em camadas
Ao abrir a página inicial (uma vez por sessão): pote transparente visível desde o início com o nível do bolo
(foto real do bolo de pote da loja) subindo contínuo e parando em
cada camada (massa, creme, massa, cobertura com coco) —
o pote desenhado em CSS saiu em 28/12/2026 porque tinha cara de
desenho/IA. Logo real da loja surgindo acima, nome da loja,
texto "Montando as camadas do seu bolo de pote…" e barrinha de
progresso em calda (vermelho→terracota→dourado), sobre fundo marrom
com textura xadrez sutil, vinheta quente e brilho LED — paleta da
loja, nada genérico nem cor sólida. Já nasce visível no HTML do
servidor, desde o primeiro paint — o cardápio nunca aparece antes
dela (script inline no layout marca `sem-intro` no <html> antes de
pintar quando já foi vista na sessão, em reduced-motion ou fora da
inicial, e o CSS crítico esconde o overlay nesses casos, sem piscar
nem um nem outro). Dura ~4,4 s, com calma, com a barrinha subindo; toque para entrar
pula direto para a transição final. Ao fim, a animação sobe revelando
o cardápio (já carregado inteiro por baixo, sem delay): o pote se
desfaz um pouquinho mais devagar (~1,5 s de dissolução) e a logo voa
da posição central até a lateral do hero (FLIP medindo os dois
retângulos, ~1,05 s), pousando exatamente sobre a logo do cardápio —
que fica invisível, junto com a do cabeçalho, enquanto a intro está
ativa, sem logo duplicada — e dali segue subindo e descendo com o
`logo-flutua` que já existe. Cabeçalho assentando e conteúdo com fade
(classe `intro-abrindo` no body). Quem não vê a intro vê as logos
normais desde o início. `prefers-reduced-motion`: não aparece.
Onde: `src/components/Entrada.tsx`, `src/components/Abertura.tsx` e
bloco `/* 35. Intro de carregamento ... */` em `src/app/entrada.css`.
Remover: apagar esse bloco CSS, `Entrada.tsx` e o uso de
`<Abertura />` em `src/app/layout.tsx`.

## 36. Leque de fotos nos Destaques
Vitrine "Destaques" (produtos reais do catálogo, foto/nome/preço)
entre o hero e as categorias, em leque: cartão central reto e maior,
vizinhos inclinados (cerca de -9°/+9°) e menores atrás, os próximos
mais inclinados e apagados. Arrastar com o dedo para o lado ou tocar
num cartão lateral traz ele ao centro com transição fluida (~450 ms);
setas anterior/próximo e pontinhos na paleta; toque no central abre o
produto. Sem autoplay e sem fotos soltas pela tela. O cartão central
reaproveita a paralaxe 3D (29). Sem JS ou com
`prefers-reduced-motion`: lista simples rolável com todos os
destaques acessíveis. Onde: `src/components/DestaquesLeque.tsx` e
bloco `/* 36. Leque de fotos ... */` em `src/app/redesign.css`.
Remover: apagar esse bloco e o componente, voltando a seção simples
na página inicial.

## 37. Folha de edição da loja sobe da base
Botão "Editar" na faixa do cabeçalho (só para a dona logada como
admin, telefone em `ADMIN_TELEFONES`) abre a folha de horário/status
subindo da base do celular, no mesmo movimento das confirmações da
página. Onde: `src/components/EditarHorarioLoja.tsx` e bloco
`/* Edição inline da loja (fase A) ... 37. ... */` no fim de
`src/app/redesign.css`. Remover: apagar esse bloco CSS, o componente
e o uso `<EditarHorarioLoja />` em `src/components/Cabecalho.tsx`
(a edição some; o horário volta a ser só o da config do código).

## 38. Folha de edição de produto sobe da base
Botão "Editar" em cada card e "+ Adicionar produto" no fim de cada
categoria (só para a dona logada como admin, telefone em
`ADMIN_TELEFONES`) abrem a folha de produto subindo da base do
celular, no mesmo movimento da folha de horário (37) e das
confirmações da página: nome, preço, categoria, descrição, foto com
prévia e pausar/reativar. Onde: `src/components/EditarProduto.tsx` e
bloco `/* Edição inline de produto (fase B) ... 38. ... */` no fim de
`src/app/redesign.css`. Remover: apagar esse bloco CSS, o componente
e os usos dele em `CardProduto.tsx`, `src/app/page.tsx`,
`src/app/categoria/[slug]/page.tsx` e `src/app/produto/[slug]/page.tsx`
(a edição some; o cardápio segue lendo o banco/código como estiver).

## 43. Cartões de pedido/cupom sobem ao abrir a lista
Nas páginas da dona dentro da loja (Pedidos da loja e Cupons, só
para a admin logada), cada cartão de pedido/cupom entra subindo
com fade (~380 ms), os primeiros com um pequeno atraso em cascata
(0–200 ms). Sem JS de animação e com `prefers-reduced-motion`:
cartões parados, lista igual. Onde: bloco
`/* Pedidos e cupons da loja (fase C) ... 39. ... */` no fim de
`src/app/redesign.css`. Remover: apagar esse bloco, os componentes
`PedidosLoja.tsx`/`CuponsLoja.tsx`/`AcessoLoja.tsx`, as páginas
`/pedidos-da-loja` e `/cupons-da-loja` e os links da admin no menu
de `src/components/Cabecalho.tsx` (pedidos e cupons voltam a ser
só pelo Supabase).

## 39. Botão elástico nos CTAs principais
O botão principal encolhe ao tocar e volta com leve elasticidade ao
soltar (resposta imediata ao toque, sem atrasar a ação).
Onde: botões principais. Remover: bloco `/* 39. Botão elástico ... */`
em `src/app/redesign.css`.

## 40. Finalizar vira progresso
Ao tocar em finalizar, o botão mostra "Enviando pedido…" com uma
barrinha de progresso dentro dele enquanto o pedido registra; se der
erro, volta ao normal na hora, sem travar.
Onde: checkout. Remover: bloco `/* 40. Finalizar vira progresso */`
em `src/app/redesign.css` e o estado `enviando` em
`src/components/Checkout.tsx`.

## 41. Fim da lista estica
Mantém o esticão nativo do celular ao chegar no fim da página, sem
travar a rolagem nem esconder conteúdo.
Onde: página inteira. Remover: bloco `/* 41. Fim da lista estica */`
em `src/app/redesign.css`.

## 42. Hero revela com máscara suave
O hero abre com um recorte suave de baixo para cima em cerca de
0,55 s ao abrir a página, sem atrasar o catálogo (já carregado).
Onde: hero da página inicial. Remover: bloco
`/* 42. Hero revela com máscara suave */` em `src/app/redesign.css`.

## 44. Sonzinhos do site
Sons curtos sintetizados no navegador (sem arquivo, sempre baixinhos,
só a partir de toque do cliente): plim subindo ao adicionar ao
carrinho, descendo ao remover, tick ao trocar de categoria,
cliquezinho no +/-, arpejo alegre no cupom aplicado, sininho no
pedido enviado, soprinho no menu e dois tons baixos no erro de cupom.
Onde: `src/lib/sons.ts` e chamadas `tocarSom(...)` em Interacoes,
Cabecalho, Carrinho e Checkout. Remover: apagar `sons.ts` e as chamadas.

## 45. Selo do produto (Mais vendido / Novo)
Selo no canto do card com pop ao aparecer e pulso suave contínuo.
Escolhido no Editar do produto (login especial). Onde:
`src/components/CardProduto.tsx` e bloco `/* 45. Selo do produto */`
em `src/app/redesign.css`. Remover: o bloco CSS e o selo no card.

## 46. Promoção com desconto
Preço antigo riscado ao lado do atual e selinho "-X%" com pop.
Preço antigo informado no Editar; a venda continua pelo preço atual.
Onde: card e bloco `/* 46. Promoção */` em `src/app/redesign.css`.

## 47. Aviso de encomenda para festa
Faixa na home pedindo encomenda com antecedência pelo WhatsApp
(sem prazo inventado), entrando com subida suave. Onde:
`src/app/page.tsx` e bloco `/* 47. Aviso de encomenda */` no CSS.

## 48. Resuminho do dia
Pedidos de hoje, vendido hoje e aguardando confirmação no topo de
Pedidos da loja (login especial), com pop suave. Dado real da lista
de pedidos. Onde: `src/components/PedidosLoja.tsx` e bloco
`/* 48. Resuminho do dia */` no CSS.
