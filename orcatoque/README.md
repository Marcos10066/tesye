# OrçaToque

Orçamento com a marca do prestador, enviado por link no WhatsApp e aprovado com um toque. Sem mensalidade.

React + Vite, sem servidor próprio: o navegador fala direto com o Supabase, e o RLS do banco separa os dados de cada empresa.

## Rodar

    npm install
    npm run dev      # usa o Supabase de produção, a menos que .env defina outro
    npm test
    npm run build

## Publicar (Cloudflare Workers ligado ao GitHub)

- Diretório raiz: `orcatoque`
- Build: `npm run build`
- Deploy: `npx wrangler deploy`
- Variável de build: `VITE_CONTACT_EMAIL` (e-mail público de contato, exibido em Privacidade e Termos)

O `vercel.json` deixa o projeto pronto também para a Vercel.

## Antes de divulgar

1. Aplicar `supabase/migrations/20261222000000_sem_mensalidade_e_excluir_conta.sql`. As outras migrações já estão no banco.
2. Supabase > Authentication > URL Configuration: Site URL e `https://SEU-ENDERECO/nova-senha` em Redirect URLs.
3. Supabase > Authentication > SMTP: configurar um remetente próprio, para o "Esqueci minha senha" chegar aos usuários.
4. Definir `VITE_CONTACT_EMAIL`.
