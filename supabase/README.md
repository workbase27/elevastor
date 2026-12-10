# Supabase — Elevastor

Projeto: `Elevastor`  
Project ID: `araffvqmlryztaarucsa`  
Região: `sa-east-1`

## O que está versionado

- `migrations/20261210125239_create_elevastor_core_schema.sql`: schema operacional normalizado, perfis e RLS.
- `migrations/20261210140000_harden_functions_and_add_fk_indexes.sql`: hardening, índices e `account_states`, a camada de persistência compatível com o dashboard HTML/JS atual.
- `functions/public-contact/index.ts`: endpoint público para leads e suporte. Ele usa a credencial administrativa somente no runtime do Supabase.
- `supabase-config.js`, `supabase-client.js` e `supabase-state.js`: cliente público, Auth e sincronização remota com RLS.

A chave publishable está no cliente por design. Ela não é secreta e só pode acessar o que as políticas RLS permitem. Nunca inclua uma chave `service_role` no Git, no navegador ou em arquivos `.env` publicados.

## Aplicação obrigatória pelo SQL Editor

A migration inicial foi aplicada anteriormente ao projeto, mas não foi revalidada nesta etapa. A migration de hardening/persistência continua pendente de confirmação remota. No Dashboard do Supabase, abra **SQL Editor**:

1. Antes de executar a migration inicial, confira em **Database > Migrations** se `20261210125239_create_elevastor_core_schema.sql` já consta no histórico. Execute-a somente se não constar.
2. Execute o conteúdo completo de `migrations/20261210140000_harden_functions_and_add_fk_indexes.sql`.

Depois, abra **Database > Linter** e confirme:

- todas as tabelas `public` têm RLS habilitado;
- `public.handle_new_user` não é executável por `anon` nem `authenticated`;
- não há alertas de chave estrangeira sem índice.

## Autenticação

Em **Authentication > Providers**, habilite Email. Defina a URL de produção em:

- **Authentication > URL Configuration > Site URL**
- **Authentication > URL Configuration > Redirect URLs**

O cadastro usa confirmação de e-mail quando ela estiver habilitada. A função `handle_new_user` cria o perfil automaticamente a partir de `auth.users`.

## Edge Function de formulários públicos

Execute localmente, com o Supabase CLI autenticado:

```bash
supabase functions deploy public-contact --project-ref araffvqmlryztaarucsa
supabase secrets set ALLOWED_ORIGIN=https://SEU-DOMINIO.example --project-ref araffvqmlryztaarucsa
```

`SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` são disponibilizados pelo ambiente da função. Não coloque a service role no repositório. Configure `ALLOWED_ORIGIN` com o domínio HTTPS exato de produção antes de usar o endpoint.

## Teste manual após deploy

1. Crie duas contas distintas pelo site.
2. Em cada uma, cadastre cliente, elevador, chamado, visita e contrato.
3. Atualize a página e confirme a persistência.
4. Em uma conta, confirme que os dados da outra não aparecem.
5. Envie um lead e uma solicitação de suporte pela landing page.
6. No SQL Editor, execute testes autenticados com JWTs diferentes para confirmar RLS.
7. Rode o Security Advisor e corrija qualquer alerta antes do lançamento.

## Variáveis públicas

- `SUPABASE_URL`
- `SUPABASE_PUBLISHABLE_KEY`

Para este frontend estático, esses valores ficam em `supabase-config.js`. Em um pipeline de deploy, esse arquivo pode ser gerado a partir das variáveis públicas equivalentes. Arquivos `.env` continuam ignorados pelo Git.
