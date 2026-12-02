# Escola Virtual — Plataforma Multi-tenant (Multi-Escolas)

> Plataforma completa de ensino a distância (EAD/LMS) inspirada em Khan Academy + Google Classroom, com arquitetura **multi-tenant**: cada escola é um tenant isolado com seus próprios usuários, turmas, salas, disciplinas e dados pedagógicos.

## Arquitetura

### Isolamento de dados (Multi-tenancy)
- Tabela `escolas` = tenants (cada escola é um registro)
- Toda tabela transacional possui a coluna `tenant_id` (FK → `escolas.id`)
- O backend injeta `tenant_id` via JWT e filtra `WHERE tenant_id = X` em todas as consultas
- Nenhum usuário de Escola A consegue acessar dados de Escola B (nem via frontend, nem via backend, nem diretamente no banco)

### Perfis de usuário (RBAC)
| Perfil | Pode |
|--------|------|
| admin | Gerenciar escola, usuários, turmas, disciplinas, matrículas, relatórios |
| coordenador | Acompanhar pedagogia, turmas, notas, frequência |
| professor | Suas salas, aulas, atividades, provas, correções, notas de seus alunos |
| aluno | Suas salas, aulas, atividades, provas, notas, certificados |
| responsavel | Notas, frequência, tarefas e comunicados de seu(s) aluno(s) |
| secretaria | Matrículas, documentos, histórico escolar |

## Estrutura de pastas

```
escola-virtual/
├── schema.sql                 # Banco de dados PostgreSQL (25 tabelas, multi-tenant)
├── backend/                   # API REST (Node.js/Express ou Python/FastAPI)
│   └── src/
│       ├── controllers/       # Controladores por recurso
│       ├── models/            # Modelos de dados
│       ├── routes/            # Rotas da API
│       ├── middleware/        # Autenticação, tenant, validação
│       ├── services/          # Regras de negócio
│       ├── db/                # Conexão e migrations
│       ├── utils/             # Utilitários (JWT, hash, etc.)
│       └── tests/             # Testes automatizados
├── frontend/                  # Next.js + TypeScript + Tailwind
│   └── src/
│       ├── app/
│       │   ├── api/           # Rotas API do frontend (se necessário)
│       │   ├── auth/          # Login, cadastro, recuperação de senha
│       │   └── dashboard/
│       │       ├── admin/     # Painel administrativo
│       │       ├── professor/ # Painel do professor
│       │       ├── aluno/     # Painel do aluno
│       │       ├── responsavel/ # Painel do responsável
│       │       └── escola/    # Configurações da escola (tenant)
│       ├── components/
│       │   ├── ui/            # Componentes base (botão, input, modal, etc.)
│       │   ├── layout/        # Sidebar, header, footer
│       │   ├── admin/         # Componentes específicos admin
│       │   ├── professor/
│       │   ├── aluno/
│       │   ├── responsavel/
│       │   └── common/        # Componentes compartilhados
│       ├── lib/               # Configurações (prisma, supabase, etc.)
│       ├── hooks/             # Hooks customizados
│       ├── types/             # Tipos TypeScript
│       └── styles/            # CSS globais
└── docs/                      # Documentação adicional
```

## Módulos funcionais

1. **Autenticação** — cadastro/login por perfil, JWT, senhas criptografadas (bcrypt)
2. **Escolas (Tenants)** — cadastro e configuração de cada escola
3. **Usuários e Perfis** — RBAC com controle granular de permissões
4. **Turmas e Disciplinas** — cadastro e organização
5. **Salas Virtuais** — código de acesso, mural, biblioteca de materiais
6. **Aulas e Conteúdos** — vídeos, textos, PDFs, apresentações, links
7. **Atividades e Tarefas** — criação, entrega, correção, notas
8. **Provas e Avaliações** — banco de questões, sorteio, tempo, correção automática
9. **Notas e Frequência** — boletim, histórico escolar
10. **Mensagens e Notificações** — comunicação interna por perfil
11. **Calendário Escolar** — provas, entregas, feriados, aulas ao vivo
12. **Aulas ao Vivo** — agendamento, link, gravação, presença
13. **Biblioteca Digital** — materiais por disciplina/série
14. **Certificados** — emissão automática, código de validação, PDF
15. **Gamificação** — pontos, medalhas, níveis, conquistas
16. **Relatórios** — PDF/Excel para gestores
17. **Auditoria** — log de ações administrativas

## 📡 Endpoints da API (Backend)

### Autenticação (`/auth`)
| Método | Endpoint | Descrição | Perfil |
|--------|----------|-----------|--------|
| POST | `/auth/cadastrar` | Cadastra usuário vinculado a uma escola | Público |
| POST | `/auth/login` | Autentica e retorna JWT com `tenant_id` | Público |
| GET | `/auth/perfil` | Dados do usuário logado | Autenticado |
| POST | `/auth/verificar` | Valida token e retorna sessão | Público |
| GET | `/auth/perfis` | Lista perfis disponíveis | Público |
| GET | `/auth/escolas` | Lista escolas para escolha de tenant | Público |

### Escolas (`/escolas`) — apenas admin master
| Método | Endpoint | Descrição |
|--------|----------|-----------|
| GET | `/escolas` | Listar todas as escolas |
| GET | `/escolas/:id` | Buscar escola pelo ID |
| POST | `/escolas` | Criar nova escola |
| PUT | `/escolas/:id` | Atualizar escola |
| DELETE | `/escolas/:id` | Desativar escola (soft delete) |

### Turmas (`/turmas`) — isolamento por tenant_id
| Método | Endpoint | Descrição | Perfil |
|--------|----------|-----------|--------|
| GET | `/turmas` | Listar turmas do tenant | Autenticado |
| GET | `/turmas/:id` | Buscar turma pelo ID | Autenticado |
| POST | `/turmas` | Criar nova turma | admin, coordenador, secretaria |
| PUT | `/turmas/:id` | Atualizar turma | admin, coordenador, secretaria |
| DELETE | `/turmas/:id` | Desativar turma | admin, coordenador, secretaria |

### Disciplinas (`/disciplinas`) — isolamento por tenant_id
| Método | Endpoint | Descrição | Perfil |
|--------|----------|-----------|--------|
| GET | `/disciplinas` | Listar disciplinas do tenant | Autenticado |
| GET | `/disciplinas/:id` | Buscar disciplina pelo ID | Autenticado |
| POST | `/disciplinas` | Criar nova disciplina | admin, coordenador, secretaria |
| PUT | `/disciplinas/:id` | Atualizar disciplina | admin, coordenador, secretaria |
| DELETE | `/disciplinas/:id` | Desativar disciplina | admin, coordenador, secretaria |

### Salas Virtuais (`/salas`) — isolamento por tenant_id
| Método | Endpoint | Descrição | Perfil |
|--------|----------|-----------|--------|
| GET | `/salas` | Listar salas do tenant | Autenticado |
| GET | `/salas/:id` | Buscar sala pelo ID | Autenticado |
| GET | `/salas/codigo/:codigo_externo` | Buscar sala por código (alunos entram) | Público |
| POST | `/salas` | Criar nova sala | admin, coordenador, secretaria, professor |
| PUT | `/salas/:id` | Atualizar sala | admin, coordenador, secretaria, professor |
| DELETE | `/salas/:id` | Desativar sala | admin, coordenador, secretaria, professor |

### Módulos (`/salas/:sala_id/modulos`) — isolamento por tenant_id
| Método | Endpoint | Descrição | Perfil |
|--------|----------|-----------|--------|
| GET | `/salas/:sala_id/modulos` | Listar módulos de uma sala | Autenticado |
| GET | `/modulos/:id` | Buscar módulo pelo ID | Autenticado |
| POST | `/salas/:sala_id/modulos` | Criar novo módulo | admin, coordenador, secretaria, professor |
| PUT | `/modulos/:id` | Atualizar módulo | admin, coordenador, secretaria, professor |
| DELETE | `/modulos/:id` | Desativar módulo | admin, coordenador, secretaria, professor |

### Aulas (`/modulos/:modulo_id/aulas`) — isolamento por tenant_id
| Método | Endpoint | Descrição | Perfil |
|--------|----------|-----------|--------|
| GET | `/modulos/:modulo_id/aulas` | Listar aulas de um módulo | Autenticado |
| GET | `/aulas/:id` | Buscar aula pelo ID | Autenticado |
| POST | `/modulos/:modulo_id/aulas` | Criar nova aula | admin, coordenador, secretaria, professor |
| PUT | `/aulas/:id` | Atualizar aula | admin, coordenador, secretaria, professor |
| DELETE | `/aulas/:id` | Despublicar aula | admin, coordenador, secretaria, professor |
| POST | `/aulas/:id/publicar` | Publicar aula (visível para alunos) | admin, coordenador, secretaria, professor |

### Exercícios Interativos (`/aulas/:aula_id/exercicios`) — isolamento por tenant_id
| Método | Endpoint | Descrição | Perfil |
|--------|----------|-----------|--------|
| GET | `/aulas/:aula_id/exercicios` | Listar exercícios de uma aula | Autenticado |
| GET | `/exercicios/:id` | Buscar exercício pelo ID | Autenticado |
| POST | `/aulas/:aula_id/exercicios` | Criar novo exercício | admin, coordenador, secretaria, professor |
| PUT | `/exercicios/:id` | Atualizar exercício | admin, coordenador, secretaria, professor |
| DELETE | `/exercicios/:id` | Remover exercício | admin, coordenador, secretaria, professor |

### Atividades (`/salas/:sala_id/atividades`) — isolamento por tenant_id
| Método | Endpoint | Descrição | Perfil |
|--------|----------|-----------|--------|
| GET | `/salas/:sala_id/atividades` | Listar atividades de uma sala | Autenticado |
| GET | `/atividades/:id` | Buscar atividade pelo ID | Autenticado |
| POST | `/salas/:sala_id/atividades` | Criar nova atividade | admin, coordenador, secretaria, professor |
| PUT | `/atividades/:id` | Atualizar atividade | admin, coordenador, secretaria, professor |
| DELETE | `/atividades/:id` | Despublicar atividade | admin, coordenador, secretaria, professor |
| POST | `/atividades/:id/publicar` | Publicar atividade (visível para alunos) | admin, coordenador, secretaria, professor |

### Entregas (`/atividades/:atividade_id/entregas`) — isolamento por tenant_id
| Método | Endpoint | Descrição | Perfil |
|--------|----------|-----------|--------|
| GET | `/atividades/:atividade_id/entregas` | Listar entregas de uma atividade | Autenticado |
| GET | `/entregas/:id` | Buscar entrega pelo ID | Autenticado |
| POST | `/atividades/:atividade_id/entregas` | Criar/atualizar entrega de aluno | Aluno (próprio) / Professor |
| GET | `/entregas/minhas` | Listar minhas entregas (aluno) | Aluno |
| GET | `/entregas/pendentes-correcao` | Listar entregas pendentes de correção | Professor/Gestor |
| PUT | `/entregas/:id/corrigir` | Corrigir entrega (nota + feedback) | Professor/Gestor |

### Tentativas e Respostas de Avaliação (`/avaliacoes`) — isolamento por tenant_id
| Método | Endpoint | Descrição | Perfil |
|--------|----------|-----------|--------|
| POST | `/avaliacoes/:avaliacao_id/tentativas` | Iniciar tentativa de avaliação (aluno) | Autenticado |
| POST | `/tentativas/:tentativa_id/respostas` | Salvar resposta de uma questão | Autenticado |
| POST | `/tentativas/:tentativa_id/finalizar` | Finalizar tentativa e corrigir automaticamente | Autenticado |
| GET | `/tentativas/:tentativa_id/resultado` | Buscar resultado da tentativa (nota, detalhes) | Autenticado |
| GET | `/aluno/tentativas` | Listar minhas tentativas | Aluno |
| GET | `/avaliacoes/:avaliacao_id/tentativas` | Listar tentativas da avaliação | Professor/Gestor |

### Integração com a API BNCC (`/bncc`) — busca de habilidades oficiais
| Método | Endpoint | Descrição | Perfil |
|--------|----------|-----------|--------|
| GET | `/bncc/habilidade/:codigo` | Consultar habilidade BNCC pelo código | Autenticado |
| POST | `/bncc/buscar` | Buscar habilidades por tema (busca semântica) | Autenticado |
| POST | `/bncc/importar-questoes` | Importar habilidades BNCC como questões locais | admin, coordenador, secretaria, professor |

## ✅ Funcionalidades implementadas (versão completa)

### Backend — API REST completa com 12 módulos
1. **Autenticação** — cadastro/login por perfil, JWT com `tenant_id`, bcrypt
2. **Escolas (Tenants)** — CRUD completo, isolamento multi-tenant
3. **Turmas** — CRUD com isolamento por escola
4. **Disciplinas** — CRUD com isolamento por escola
5. **Salas Virtuais** — CRUD, código de acesso para alunos, validação de relacionamentos
6. **Módulos** — unidades didáticas dentro de salas, ordenação automática
7. **Aulas** — conteúdo (texto, vídeo, PDF, apresentação, link), publicação controlada
8. **Exercícios Interativos** — questões vinculadas a aulas, múltiplos tipos
9. **Atividades** — tarefas/provas com prazo, publicação, contagem de entregas
10. **Entregas** — envio de respostas/arquivos, status (pendente/entregue/atrasada/corrigida), correção com nota e feedback
11. **Questões** — banco de questões com tipos, dificuldade, sorteio aleatório
12. **Avaliações** — provas montadas a partir de questões, tempo configurável, correção automática
13. **Respostas de Avaliação** — alunos respondem, sistema corrige automaticamente, nota final
14. **Integração BNCC** — busca de habilidades oficiais da BNCC por código ou tema, importação como questões
15. **Boletim Escolar** — geração de boletins com notas, médias e frequência por aluno/turma/período
16. **Dashboard** — métricas e indicadores para professores e gestores (desempenho, frequência, evolução)
17. **Provas Externas** — acompanhamento de ENEM, simulados, vestibulares com resultados e estatísticas
18. **Cadastro de Alunos via Link / QR Code** — geração de links únicos e QR codes para matrícula de alunos

## 🔐 Login Master (Desenvolvedor)

O sistema inclui um usuário **master** com acesso global a todas as escolas (multi-tenant). Ele pode:
- Listar, criar e desativar qualquer escola
- Criar administradores, professores, alunos e outros perfis em qualquer escola
- Listar usuários de cada escola

### Credenciais padrão do Master

| Campo | Valor |
|-------|-------|
| E-mail | `master@escolavirtual.com` |
| Senha | `Master@123` |
| Perfil | `master` |
| Tenant ID | `null` (acesso global) |

### Login como Master

```http
POST /auth/login
Content-Type: application/json

{
  "email": "master@escolavirtual.com",
  "senha": "Master@123"
}
```

### Rotas Master (`/master`) — apenas perfil master

| Método | Endpoint | Descrição |
|--------|----------|-----------|
| `GET` | `/master/escolas` | Listar todas as escolas |
| `GET` | `/master/escolas/:id` | Buscar escola pelo ID |
| `POST` | `/master/escolas` | Criar nova escola |
| `DELETE` | `/master/escolas/:id` | Desativar escola |
| `GET` | `/master/escolas/:escolaId/usuarios` | Listar usuários de uma escola |
| `POST` | `/master/escolas/:escolaId/usuarios` | Criar usuário em uma escola |
| `DELETE` | `/master/escolas/:escolaId/usuarios/:usuarioId` | Desativar usuário |

### Exemplo: Criar uma nova escola via Master

```http
POST /master/escolas
Authorization: Bearer TOKEN_MASTER
Content-Type: application/json

{
  "nome": "Colégio Novo",
  "email": "contato@colegionovo.edu.br",
  "cnpj": "11.222.333/0001-44",
  "plano": "premium"
}
```

### Exemplo: Criar um professor em uma escola específica

```http
POST /master/escolas/UUID-DA-ESCOLA/usuarios
Authorization: Bearer TOKEN_MASTER
Content-Type: application/json

{
  "nome": "Maria Silva",
  "email": "maria@colegionovo.edu.br",
  "senha": "Prof@123",
  "perfil": "professor"
}
```

## 📊 Boletim Escolar (`/boletim`) — isolamento por tenant_id

| Método | Endpoint | Descrição | Perfil |
|--------|----------|-----------|--------|
| POST | `/boletim/gerar` | Gerar boletim de aluno (notas, média, frequência) | admin, coordenador, secretaria, professor |
| GET | `/boletim/turma` | Listar boletins de uma turma | Autenticado |
| GET | `/boletim/aluno/:aluno_id` | Buscar boletim de um aluno (período/ano) | Autenticado |
| GET | `/boletim/aluno/:aluno_id/historico` | Histórico de boletins do aluno | Autenticado |
| GET | `/boletim/relatorio/turma` | Relatório consolidado de boletins (médias, status) | admin, coordenador, secretaria |

## 📈 Dashboard (`/dashboard`) — isolamento por tenant_id

| Método | Endpoint | Descrição | Perfil |
|--------|----------|-----------|--------|
| GET | `/dashboard/metricas-escola` | Métricas gerais (alunos, professores, turmas, etc.) | admin, coordenador, secretaria |
| GET | `/dashboard/desempenho-turma` | Desempenho por turma (médias, disciplinas) | Autenticado |
| GET | `/dashboard/desempenho-disciplina` | Desempenho por disciplina (mín, máx, média) | Autenticado |
| GET | `/dashboard/frequencia-turma` | Frequência por turma (percentual de presença) | Autenticado |
| GET | `/dashboard/alunos-desempenho-baixo` | Alunos abaixo da média (intervenção pedagógica) | admin, coordenador, secretaria, professor |
| GET | `/dashboard/evolucao-notas` | Evolução de notas ao longo do tempo (gráficos) | Autenticado |
| GET | `/dashboard/professor` | Dashboard do professor (suas salas e turmas) | admin, coordenador, secretaria, professor |

## 📝 Provas Externas (`/provas-externas`) — isolamento por tenant_id

| Método | Endpoint | Descrição | Perfil |
|--------|----------|-----------|--------|
| GET | `/provas-externas` | Listar provas externas (ENEM, simulados, vestibulares) | Autenticado |
| GET | `/provas-externas/:id` | Buscar prova externa pelo ID | Autenticado |
| POST | `/provas-externas` | Criar nova prova externa | admin, coordenador, secretaria, professor |
| POST | `/provas-externas/resultado` | Registrar resultado de aluno na prova | admin, coordenador, secretaria, professor |
| GET | `/provas-externas/:id/resultados` | Listar resultados de uma prova externa | Autenticado |
| GET | `/provas-externas/aluno/:aluno_id/resultados` | Resultados de provas externas por aluno | Autenticado |
| GET | `/provas-externas/estatisticas` | Estatísticas gerais de provas externas | Autenticado |

## 📱 Cadastro de Alunos via Link / QR Code (`/cadastro-aluno`)

| Método | Endpoint | Descrição | Perfil |
|--------|----------|-----------|--------|
| POST | `/cadastro-aluno/link` | Criar link de convite para matrícula de aluno | admin, coordenador, secretaria |
| GET | `/cadastro-aluno/links` | Listar links de convite (usados/disponíveis) | admin, coordenador, secretaria |
| GET | `/cadastro-aluno/validar/:token` | Validar token de link (público — aluno acessa) | Público |
| GET | `/cadastro-aluno/qrcode/:token` | Gerar dados do QR code (público — exibição/impressão) | Público |
| POST | `/cadastro-aluno/link/:token/usar` | Marcar link como usado após cadastro | Autenticado |
| GET | `/cadastro-aluno/estatisticas` | Estatísticas de links de convite | admin, coordenador, secretaria |

### Fluxo de cadastro via link/QR code:

1. **Gestor cria um link** → `POST /cadastro-aluno/link` com dados do aluno
2. **Sistema gera token único** e URL de cadastro + dados do QR code
3. **Aluno recebe o link ou escaneia o QR code** → acessa `/cadastro/{token}`
4. **Sistema valida o token** → `GET /cadastro-aluno/validar/:token`
5. **Aluno preenche cadastro** e sistema marca link como usado → `POST /cadastro-aluno/link/:token/usar`

## Próximos passos de implementação

1. Painéis por perfil (admin, professor, aluno, responsável) — frontend Next.js
2. Implementar RLS (Row Level Security) no PostgreSQL para isolamento físico
3. Notificações e mensagens internas
4. Calendário escolar e aulas ao vivo
5. Certificados e gamificação


## 🚀 Publicar no GitHub

Consulte [`GITHUB_PUBLICACAO.md`](../GITHUB_PUBLICACAO.md) na raiz para o guia passo a passo de:
- Criação do repositório
- Primeiro commit e push
- Configuração de secrets (Docker Hub)
- CI/CD com GitHub Actions
- Deploy com Docker
Consulte [`GITHUB_PUBLICACAO.md`](../GITHUB_PUBLICACAO.md).

1. Configurar backend (Express/Node.js ou FastAPI/Python) com conexão PostgreSQL
2. Implementar middleware de autenticação JWT + injeção de `tenant_id`
3. Criar rotas de: escolas, autenticação, usuários, turmas, salas
4. Desenvolver frontend Next.js com painéis por perfil
5. Implementar RLS (Row Level Security) no PostgreSQL para isolamento físico

## Segurança e privacidade

- Senhas criptografadas com bcrypt
- JWT com expiração e refresh token
- Controle de acesso por função (RBAC) no backend e banco
- Isolamento de dados por `tenant_id`
- LGPD: consentimento de responsáveis para menores, política de privacidade, termos de uso
- Auditoria de ações administrativas
