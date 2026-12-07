# Abatti · Faturamento

App de pedidos e faturamento da Abatti. Funciona no celular (todos os tamanhos), no tablet e no notebook, e pode ser instalado na tela inicial do celular como um app.

Configure `ADMIN_USERNAME` e `ADMIN_PASSWORD` no ambiente antes do primeiro login. A senha é guardada no banco com hash bcrypt, nunca em texto puro.

---

## O que o app faz

| Tela | O que tem |
|---|---|
| **Login** | Logo Abatti no centro, usuário e senha. Bloqueia por 15 min depois de 8 tentativas erradas. |
| **Início** | Faturamento do mês ao vivo (atualiza sozinho a cada 20 s e quando você volta para o app), recebido no mês, a receber, em atraso, **alertas** de parcelas vencidas e que vencem nos próximos 5 dias (com botão de WhatsApp para lembrar a cliente e botão para marcar como recebido), últimos pagamentos, pendentes e últimas vendas. |
| **Novo pedido** | Nome, telefone (com máscara), produtos com valor ao lado (o primeiro aparece pronto e o "Adicionar mais produto" fica mais claro embaixo; até 50 produtos por pedido), forma de pagamento (**à vista**, **com entrada + parcelas** ou **parcelado**), número de parcelas, data do 1º vencimento, observação. A data do pedido é automática e o plano de parcelas aparece antes de salvar. |
| **Pedidos** | Lista com busca (nome, telefone, produto ou nº do pedido) e filtros: todos, pendentes, atrasados e pagos. |
| **Detalhe do pedido** | Editar nomes e valores, adicionar ou excluir produtos (até 50 itens); alterações atualizam o total e recalculam parcelas em aberto, preservando pagamentos registrados. Também mostra parcelas com botão de "pago"/"desfazer", quitar tudo, editar dados da cliente, ligar, WhatsApp e excluir. |
| **Faturamento** | Fechamento do mês (total vendido, pedidos, ticket médio, recebido, a receber), divisão por forma de pagamento, pedidos do mês, os últimos 12 meses e botão **Exportar** (planilha CSV que abre no Excel ou no Google Planilhas). |

## Tecnologia

- **Next.js 16** (React 19, Server Actions), TypeScript
- **PostgreSQL**: os dados ficam guardados para sempre no banco, com transações, índices e valores em centavos (sem erro de arredondamento)
- **Drizzle ORM**, com migrações versionadas na pasta `drizzle/`
- **Segurança:** sessão em cookie httpOnly assinado (JWT HS256), todas as rotas protegidas, validação de todos os dados (zod), limite de tentativas de login, cabeçalhos de segurança, exportação protegida contra fórmulas maliciosas
- **Visual:** Tailwind CSS, ícones Lucide (vetoriais, sem emojis), animações Framer Motion, fontes Jost e Cormorant Garamond (incluídas no app)
- Testado com mais de 20.000 pedidos: as telas respondem em cerca de 0,05 a 0,2 segundos

---

## Como colocar no ar

Você precisa de **duas coisas**: um lugar para o app e um banco PostgreSQL.

### Opção A: Vercel + Neon (recomendado, plano gratuito para começar)

1. **Banco:** crie uma conta em [neon.tech](https://neon.tech), crie um projeto e copie a *connection string* (a que tem `-pooler` no endereço e termina com `?sslmode=require`).
2. **Código:** suba esta pasta para um repositório no GitHub (sem a pasta `node_modules`).
3. **App:** em [vercel.com](https://vercel.com), escolha *Add New → Project*, importe o repositório e, em **Environment Variables**, adicione:
   - `DATABASE_URL`: a connection string do Neon
   - `SESSION_SECRET`: uma chave aleatória com 32 caracteres ou mais (gere com o comando abaixo)
4. Clique em **Deploy**. As tabelas do banco são criadas sozinhas durante o deploy (script `vercel-build`).
5. Abra o endereço gerado e entre com o usuário e a senha definidos em `ADMIN_USERNAME` e `ADMIN_PASSWORD`.

Gerar a chave `SESSION_SECRET`:
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

### Opção B: Railway ou Render

1. Crie um serviço **PostgreSQL** e um serviço **Web** a partir do repositório.
2. Variáveis: `DATABASE_URL` (do Postgres criado) e `SESSION_SECRET`.
3. Build: `npm install && npm run build`. Start: `npm start` (o start já aplica as migrações do banco).

### Opção C: servidor próprio (VPS) com Docker

```bash
cp .env.example .env        # edite o SESSION_SECRET (e a POSTGRES_PASSWORD, se quiser)
docker compose up -d --build
```
O app abre na porta `3000`, e o banco fica salvo no volume `abatti_pgdata`. Use HTTPS na frente (Caddy, Nginx ou Cloudflare).

---

## Variáveis de ambiente

| Variável | Obrigatória | Para que serve |
|---|---|---|
| `DATABASE_URL` | sim | Conexão com o PostgreSQL |
| `SESSION_SECRET` | sim | Chave que assina as sessões (32+ caracteres) |
| `ADMIN_USERNAME` / `ADMIN_PASSWORD` | sim, no primeiro login | Credenciais do administrador criadas no primeiro login |
| `DB_POOL_MAX` | não | Máximo de conexões por instância (padrão 10) |

## Comandos úteis

```bash
npm install            # instala as dependências
npm run dev            # roda localmente em http://localhost:3000 (precisa de .env)
npm run db:migrate     # cria/atualiza as tabelas do banco
npm run senha -- NovaSenha    # troca a senha de acesso (usa o DATABASE_URL do .env)
```

## Backup

Os dados ficam no PostgreSQL. No Neon, Railway e Render há backup automático com restauração por data. No Docker, faça backups periódicos:
```bash
docker compose exec db pg_dump -U abatti abatti > backup-$(date +%F).sql
```

## Estrutura

```
src/app/login            tela de login
src/app/(app)            telas internas (início, pedidos, novo, detalhe, faturamento)
src/app/actions          ações do servidor (login, salvar pedido, pagar parcela...)
src/app/api/export       exportação CSV do mês
src/db                   esquema e conexão do banco
src/lib                  regras: datas (fuso de São Paulo), dinheiro, parcelas, consultas
src/proxy.ts             proteção de todas as rotas
drizzle/                 migrações SQL do banco
public/                  logo (SVG), ícones do app e manifest
```
