# 🚀 Guia de Publicação no GitHub — Escola Virtual

Este guia mostra como publicar o projeto **Escola Virtual (Multi-tenant)** no GitHub do zero, incluindo CI/CD com GitHub Actions e deploy com Docker.

---

## 1. Pré-requisitos

- Conta no [GitHub](https://github.com/)
- Git instalado ([https://git-scm.com/](https://git-scm.com/))
- Node.js 18+ (para rodar localmente)
- PostgreSQL (ou usar o Docker)

---

## 2. Criar o repositório no GitHub

1. Acesse [github.com/new](https://github.com/new)
2. Nome do repositório: `escola-virtual` (ou outro de sua escolha)
3. Descrição: `Plataforma EAD/LMS multi-tenant para escolas virtuais`
4. Escolha **Público** ou **Privado**
5. **Não** inicialize com README, .gitignore ou license (já temos esses arquivos)
6. Clique em **Create repository**

---

## 3. Enviar o código para o GitHub

Abra o terminal (PowerShell) na pasta raiz do projeto (`C:\Users\lione\OneDrive\Desktop\Páginas`):

```powershell
# Entrar na pasta do projeto
cd escola-virtual

# Inicializar git (se ainda não estiver inicializado)
git init

# Adicionar remote do seu repositório (substitua SEU_USUARIO)
git remote add origin https://github.com/SEU_USUARIO/escola-virtual.git

# Adicionar todos os arquivos
git add .

# Fazer o primeiro commit
git commit -m "feat: escola virtual multi-tenant - versão inicial

- Banco PostgreSQL com 25 tabelas e isolamento por tenant_id
- Backend Express com autenticação JWT e middleware de isolamento multi-tenant
- Frontend Next.js com tipos TypeScript e estrutura por perfil
- Docker + docker-compose para deploy rápido
- GitHub Actions CI/CD"
```

Se o `git init` já foi feito antes, pule essa etapa.

---

## 4. Enviar para o GitHub (primeiro push)

```powershell
# Renomear branch para main (padrão do GitHub)
git branch -M main

# Enviar para o GitHub
git push -u origin main
```

Digite seu usuário do GitHub e um **Personal Access Token** (não a senha da conta) quando solicitado.

> 💡 Como criar um token: GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens → gere com permissão de `repo`.

---

## 5. Configurar secrets no GitHub (para CI/CD Docker)

Se quiser que o GitHub Actions faça build e push de imagens Docker automaticamente:

1. No seu repositório no GitHub, vá em **Settings** → **Secrets and variables** → **Actions**
2. Clique em **New repository secret** e adicione:
   - `DOCKERHUB_USERNAME` = seu usuário do Docker Hub
   - `DOCKERHUB_TOKEN` = token de acesso do Docker Hub

O workflow `.github/workflows/ci-cd.yml` será executado automaticamente em todo `push` para `main` ou `master`.

---

## 6. Rodar localmente (desenvolvimento)

### Com Docker (recomendado)

```powershell
# Na raiz do projeto
docker-compose up -d
```

Isso sobe:
- PostgreSQL na porta 5432
- Backend na porta 3000
- Frontend na porta 3001

Acesse: `http://localhost:3001`

### Sem Docker (manual)

```powershell
# Backend
cd escola-virtual/backend
cp .env.example .env
# Edite .env com suas configurações
npm install
node src/db/migrate.js   # cria as tabelas no PostgreSQL
npm run dev              # ou npm start

# Frontend (novo terminal)
cd escola-virtual/frontend
npm install
npm run dev              # Next.js na porta 3001
```

---

## 7. Estrutura de branches sugerida

| Branch | Uso |
|--------|-----|
| `main` | Código de produção (estável) |
| `develop` | Integração de novas funcionalidades |
| `feature/nome-da-feature` | Cada nova funcionalidade (turmas, salas, provas, etc.) |
| `hotfix/nome` | Correções urgentes em produção |

Fluxo recomendado:
1. Crie uma branch `feature/novas-turmas` a partir de `develop`
2. Desenvolva e faça commit
3. Abra um Pull Request para `develop`
4. Após revisão, faça merge em `main` para release

---

## 8. Próximos módulos a implementar

Depois de publicar, sugiro seguir esta ordem:

1. **Autenticação completa** — cadastro/login por perfil, bcrypt, refresh token
2. **Cadastro de escolas (tenants)** — primeira escola + admin master
3. **Turmas e disciplinas** — CRUD com isolamento por tenant_id
4. **Salas virtuais** — código de acesso, mural, biblioteca
5. **Aulas e conteúdos** — vídeos, textos, PDFs
6. **Atividades e provas** — entregas, correções, notas
7. **Painéis por perfil** — admin, professor, aluno, responsável

---

## 9. Estrutura final do repositório

```
escola-virtual/
├── .github/
│   └── workflows/
│       └── ci-cd.yml          # CI/CD GitHub Actions
├── .gitignore                 # Arquivos ignorados pelo git
├── docker-compose.yml         # Orquestração Docker
├── schema.sql                 # Banco PostgreSQL (25 tabelas)
├── README.md                  # Documentação do projeto
├── backend/
│   ├── Dockerfile
│   ├── .env.example
│   ├── package.json
│   └── src/
│       ├── db/
│       │   ├── connection.js
│       │   └── migrate.js
│       ├── middleware/
│       │   └── auth.js        # JWT + isolamento multi-tenant
│       └── server.js          # Express + rotas exemplo
└── frontend/
    ├── Dockerfile
    ├── package.json
    └── src/
        └── types/
            └── index.ts       # Tipos TypeScript
```

---

## 11. Deploy completo no GitHub (produção — GitHub Native)

O sistema está configurado para rodar **100% via GitHub** (sem servidor local):

### 🌐 Frontend — GitHub Pages (via GitHub Actions)

- **URL**: `https://lionelsonc-create.github.io/escola-virtual/`
- Workflow: `.github/workflows/deploy-frontend.yml`
- Gatilho: todo `push` na branch `main`
- Build: Next.js (`output: 'export'`) + `basePath: '/escola-virtual'`
- Build env: `NEXT_PUBLIC_API_URL=https://escola-virtual-backend.fly.dev`

### ⚙️ Backend — Fly.io (via GitHub Actions)

- **Imagem**: Docker (`backend/Dockerfile` — roda migrate + seed + API na porta 3000)
- **Config**: `fly.toml` na raiz do repositório
- **Workflow**: `.github/workflows/deploy-backend.yml`
- Gatilho: todo `push` na branch `main`

#### Passo a passo (uma única vez):

1. **Criar conta no Fly.io** (gratuita): https://fly.io
2. **Instalar Fly CLI** localmente:
   ```powershell
   npm install -g flyctl
   fly auth signup   # ou fly auth login
   ```
3. **Criar o token de deploy**:
   ```powershell
   flyctl auth token   # copia o token
   ```
4. **Adicionar o secret no GitHub** do repositório:
   - Settings → Secrets and variables → Actions → New repository secret
   - `FLY_API_TOKEN` = token do passo anterior

Depois de feito isso, **toda vez que você fizer `git push` na branch `main`**, o GitHub Actions:
1. Buildará a imagem Docker do backend
2. Fará deploy no Fly.io
3. Buildará e publicará o frontend no GitHub Pages

### 🗄️ Banco de dados

- **Opção A (recomendada)**: Fly Postgres (criado via CLI):
  ```powershell
  flyctl postgres create -n escola-virtual-db -r gru
  flyctl postgres connect -a escola-virtual-db -database escola_virtual
  flyctl secrets set DATABASE_URL="postgresql://..."
  ```
- **Opção B**: PostgreSQL externo (Supabase, Render, Neon, etc.) — basta definir a variável `DATABASE_URL`.

### 🔑 Variáveis de ambiente do backend (Fly.io → Secrets)

| Chave | Descrição |
|-------|-----------|
| `DATABASE_URL` | Connection string do PostgreSQL |
| `JWT_SECRET` | Segredo JWT (gerar com `openssl rand -hex 32`) |
| `JWT_EXPIRES_IN` | Expiração do token (ex: `8h`) |
| `BNCC_API_KEY` | Chave da API BNCC |
| `FRONTEND_URL` | URL do frontend (ex: `https://lionelsonc-create.github.io`) |

### ✅ Verificação

- Frontend: https://lionelsonc-create.github.io/escola-virtual/
- Backend: https://escola-virtual-backend.fly.dev/health
- Banco: PostgreSQL

---

## 10. Suporte

Se tiver dúvidas sobre:
- **Publicação no GitHub**: abra uma Issue no repositório
- **Configuração do banco**: edite `schema.sql` ou `.env`
- **Novos módulos**: crie branches `feature/` e abra Pull Requests
