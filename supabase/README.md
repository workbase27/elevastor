# Supabase — Elevastor

Projeto remoto: `Elevastor` (região `sa-east-1`).

## Migrações

- `20261210125239_create_elevastor_core_schema.sql` foi aplicada ao projeto remoto em 2026-12-10.
- `20261210140000_harden_functions_and_add_fk_indexes.sql` ainda está pendente de aplicação remota. Ela revoga a execução pública das funções internas e adiciona índices de chaves estrangeiras identificados pelo advisor.

A aplicação atual é HTML/CSS/JavaScript estático. Variáveis de ambiente não são carregadas automaticamente pelo navegador: elas precisam ser injetadas pelo provedor de hospedagem durante o deploy ou disponibilizadas em um arquivo local ignorado pelo Git.

## Variáveis públicas

- `SUPABASE_URL`
- `SUPABASE_PUBLISHABLE_KEY`

A chave publicável é a única chave que pode chegar ao navegador, sempre protegida por RLS. Nunca use `service_role` no frontend, no Git ou no arquivo de ambiente público.

## Dados públicos

Os formulários de interesse comercial e suporte devem chamar uma Edge Function com validação e limitação de taxa. Não conceda leitura pública a `leads` ou `support_requests`, nem inserção anônima direta nessas tabelas.

## Antes de ativar em produção

1. Aplique a migration de hardening pendente.
2. Confirme que o Security Advisor não aponta funções `SECURITY DEFINER` executáveis por `anon` ou `authenticated`.
3. Implemente e valide a Edge Function dos formulários públicos.
4. Configure as duas variáveis públicas no ambiente de deploy.
5. Integre os fluxos atuais de localStorage com Supabase Auth e as tabelas RLS antes de remover qualquer fallback local.
