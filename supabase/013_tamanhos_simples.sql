-- 013 — Tamanhos dos bolos simples gravados no banco: Pequeno no
-- preço atual e Grande R$ 34,90; bolo de milho e bolo de fubá com
-- queijo, Grande R$ 36,90 (Gustavo, 28/12/2026).
-- Rode no Supabase: SQL Editor > New query > Run. Pode rodar de novo.
update public.produtos set grupos = '[{"id": "tamanho", "titulo": "Escolha o tamanho", "min": 1, "max": 1, "tipo": "unica", "definePreco": true, "opcoes": [{"nome": "Pequeno", "preco": 22.9}, {"nome": "Grande", "preco": 34.9}]}]'::jsonb, atualizado_em = now() where slug = 'bolo-de-cenoura';
update public.produtos set grupos = '[{"id": "tamanho", "titulo": "Escolha o tamanho", "min": 1, "max": 1, "tipo": "unica", "definePreco": true, "opcoes": [{"nome": "Pequeno", "preco": 22.9}, {"nome": "Grande", "preco": 34.9}]}]'::jsonb, atualizado_em = now() where slug = 'bolo-de-chocolate';
update public.produtos set grupos = '[{"id": "tamanho", "titulo": "Escolha o tamanho", "min": 1, "max": 1, "tipo": "unica", "definePreco": true, "opcoes": [{"nome": "Pequeno", "preco": 22.9}, {"nome": "Grande", "preco": 34.9}]}]'::jsonb, atualizado_em = now() where slug = 'bolo-de-laranja';
update public.produtos set grupos = '[{"id": "tamanho", "titulo": "Escolha o tamanho", "min": 1, "max": 1, "tipo": "unica", "definePreco": true, "opcoes": [{"nome": "Pequeno", "preco": 22.9}, {"nome": "Grande", "preco": 34.9}]}]'::jsonb, atualizado_em = now() where slug = 'bolo-mesclado';
update public.produtos set grupos = '[{"id": "tamanho", "titulo": "Escolha o tamanho", "min": 1, "max": 1, "tipo": "unica", "definePreco": true, "opcoes": [{"nome": "Pequeno", "preco": 24.9}, {"nome": "Grande", "preco": 36.9}]}]'::jsonb, atualizado_em = now() where slug = 'bolo-de-milho';
update public.produtos set grupos = '[{"id": "tamanho", "titulo": "Escolha o tamanho", "min": 1, "max": 1, "tipo": "unica", "definePreco": true, "opcoes": [{"nome": "Pequeno", "preco": 24.9}, {"nome": "Grande", "preco": 36.9}]}]'::jsonb, atualizado_em = now() where slug = 'bolo-de-fuba-com-queijo';

select slug, nome, grupos from public.produtos where categoria = 'bolos-simples' order by ordem;
