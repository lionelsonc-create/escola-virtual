-- ============================================================================
-- ESCOLA VIRTUAL - Plataforma Multi-tenant (Multi-Escolas)
-- Banco de dados: PostgreSQL
-- Isolamento: coluna tenant_id em todas as tabelas transacionais
-- ============================================================================

-- ------------------------------------------------------------
-- 1. ESCOLAS (Tenants)
-- Cada registro = uma escola independente com sua própria administração
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS escolas (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nome            VARCHAR(200) NOT NULL,
    nome_fantasia   VARCHAR(200),
    cnpj            VARCHAR(18) UNIQUE,
    email           VARCHAR(200) NOT NULL,
    telefone        VARCHAR(30),
    endereco        TEXT,
    cidade          VARCHAR(100),
    uf              CHAR(2),
    cep             VARCHAR(10),
    logo_url        TEXT,
    plano           VARCHAR(50) DEFAULT 'basico', -- basico, premium, enterprise
    ativo           BOOLEAN DEFAULT TRUE,
    criado_em       TIMESTAMP DEFAULT NOW(),
    atualizado_em   TIMESTAMP DEFAULT NOW()
);

-- Índice para buscas rápidas por CNPJ e status
CREATE INDEX IF NOT EXISTS idx_escolas_cnpj ON escolas(cnpj);
CREATE INDEX IF NOT EXISTS idx_escolas_ativo ON escolas(ativo);

-- ------------------------------------------------------------
-- 2. USUÁRIOS (comum a todos os perfis)
-- Um usuário pertence a exatamente uma escola (tenant_id)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS usuarios (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID REFERENCES escolas(id) ON DELETE CASCADE,  -- NULL para master (acesso global)
    nome            VARCHAR(200) NOT NULL,
    email           VARCHAR(200) NOT NULL,
    senha_hash      VARCHAR(255) NOT NULL,
    telefone        VARCHAR(30),
    foto_url        TEXT,
    ativo           BOOLEAN DEFAULT TRUE,
    email_verificado BOOLEAN DEFAULT FALSE,
    ultimo_acesso   TIMESTAMP,
    criado_em       TIMESTAMP DEFAULT NOW(),
    atualizado_em   TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_usuarios_tenant ON usuarios(tenant_id);
CREATE INDEX IF NOT EXISTS idx_usuarios_email_tenant ON usuarios(email, tenant_id);

-- ------------------------------------------------------------
-- 3. PERFIS / PAPÉIS (RBAC)
-- admin, professor, aluno, responsavel, coordenador, secretaria
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS perfis (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nome            VARCHAR(50) NOT NULL UNIQUE, -- ex: 'admin', 'professor'
    descricao       TEXT,
    criado_em       TIMESTAMP DEFAULT NOW()
);

INSERT INTO perfis (nome, descricao) VALUES
('master', 'Desenvolvedor/Master — acesso global a todas as escolas'),
('admin', 'Administrador/Diretor da escola'),
('coordenador', 'Coordenador pedagógico'),
('professor', 'Professor da escola'),
('aluno', 'Aluno matriculado'),
('responsavel', 'Pai/responsável legal'),
('secretaria', 'Funcionário da secretaria')
ON CONFLICT (nome) DO NOTHING;

-- ------------------------------------------------------------
-- 4. USUARIO_PERFIS (N:N entre usuário e perfil)
-- Um usuário pode ter múltiplos perfis dentro de uma escola
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS usuario_perfis (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    usuario_id  UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    perfil_id   UUID NOT NULL REFERENCES perfis(id) ON DELETE CASCADE,
    tenant_id   UUID REFERENCES escolas(id) ON DELETE CASCADE,
    ativo       BOOLEAN DEFAULT TRUE,
    criado_em   TIMESTAMP DEFAULT NOW(),
    UNIQUE(usuario_id, perfil_id, tenant_id)
);

CREATE INDEX IF NOT EXISTS idx_usuario_perfis_usuario ON usuario_perfis(usuario_id);
CREATE INDEX IF NOT EXISTS idx_usuario_perfis_tenant ON usuario_perfis(tenant_id);

-- ------------------------------------------------------------
-- 5. TURMAS
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS turmas (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES escolas(id) ON DELETE CASCADE,
    nome            VARCHAR(100) NOT NULL, -- ex: "6º Ano A", "Turma Manhã"
    ano_letivo      INTEGER NOT NULL,      -- ex: 2026
    turno           VARCHAR(20), -- manha, tarde, noite, integral
    capacidade      INTEGER,
    sala_fisica     VARCHAR(50),
    ativa           BOOLEAN DEFAULT TRUE,
    criado_em       TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_turmas_tenant ON turmas(tenant_id);
CREATE INDEX IF NOT EXISTS idx_turmas_ativa ON turmas(ativa);

-- ------------------------------------------------------------
-- 6. DISCIPLINAS
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS disciplinas (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id   UUID NOT NULL REFERENCES escolas(id) ON DELETE CASCADE,
    nome        VARCHAR(100) NOT NULL, -- ex: Matemática, Língua Portuguesa
    codigo      VARCHAR(20),
    carga_horaria INTEGER,
    ativa       BOOLEAN DEFAULT TRUE,
    criado_em   TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_disciplinas_tenant ON disciplinas(tenant_id);
CREATE INDEX IF NOT EXISTS idx_disciplinas_ativa ON disciplinas(ativa);

-- ------------------------------------------------------------
-- 7. SALAS VIRTUAIS
-- Cada sala pertence a uma turma + disciplina + professor
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS salas_virtuais (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES escolas(id) ON DELETE CASCADE,
    turma_id        UUID REFERENCES turmas(id) ON DELETE SET NULL,
    disciplina_id   UUID REFERENCES disciplinas(id) ON DELETE SET NULL,
    professor_id    UUID REFERENCES usuarios(id) ON DELETE SET NULL,
    nome            VARCHAR(150) NOT NULL,
    codigo_externo  VARCHAR(20) UNIQUE NOT NULL, -- código para alunos entrarem
    descricao       TEXT,
    capa_url        TEXT,
    ativa           BOOLEAN DEFAULT TRUE,
    criado_em       TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_salas_tenant ON salas_virtuais(tenant_id);
CREATE INDEX IF NOT EXISTS idx_salas_codigo ON salas_virtuais(codigo_externo);
CREATE INDEX IF NOT EXISTS idx_salas_professor ON salas_virtuais(professor_id);

-- ------------------------------------------------------------
-- 8. MATRÍCULAS (aluno vinculado a turma)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS matriculas (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id   UUID NOT NULL REFERENCES escolas(id) ON DELETE CASCADE,
    aluno_id    UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    turma_id    UUID NOT NULL REFERENCES turmas(id) ON DELETE CASCADE,
    status      VARCHAR(20) DEFAULT 'ativa', -- ativa, trancada, concluida, cancelada
    data_matricula TIMESTAMP DEFAULT NOW(),
    UNIQUE(aluno_id, turma_id, tenant_id)
);

CREATE INDEX IF NOT EXISTS idx_matriculas_tenant ON matriculas(tenant_id);
CREATE INDEX IF NOT EXISTS idx_matriculas_aluno ON matriculas(aluno_id);
CREATE INDEX IF NOT EXISTS idx_matriculas_turma ON matriculas(turma_id);

-- ------------------------------------------------------------
-- 9. SALA_ALUNOS (quais alunos estão em cada sala virtual)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sala_alunos (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id   UUID NOT NULL REFERENCES escolas(id) ON DELETE CASCADE,
    sala_id     UUID NOT NULL REFERENCES salas_virtuais(id) ON DELETE CASCADE,
    aluno_id    UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    entrou_em   TIMESTAMP DEFAULT NOW(),
    UNIQUE(sala_id, aluno_id, tenant_id)
);

CREATE INDEX IF NOT EXISTS idx_sala_alunos_tenant ON sala_alunos(tenant_id);
CREATE INDEX IF NOT EXISTS idx_sala_alunos_sala ON sala_alunos(sala_id);

-- ------------------------------------------------------------
-- 10. MODULOS (unidades didáticas dentro de uma disciplina/sala)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS modulos (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id   UUID NOT NULL REFERENCES escolas(id) ON DELETE CASCADE,
    sala_id     UUID NOT NULL REFERENCES salas_virtuais(id) ON DELETE CASCADE,
    nome        VARCHAR(150) NOT NULL,
    descricao   TEXT,
    ordem       INTEGER DEFAULT 0,
    ativo       BOOLEAN DEFAULT TRUE,
    criado_em   TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_modulos_tenant ON modulos(tenant_id);
CREATE INDEX IF NOT EXISTS idx_modulos_sala ON modulos(sala_id);

-- ------------------------------------------------------------
-- 11. AULAS (conteúdo dentro de um módulo)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS aulas (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES escolas(id) ON DELETE CASCADE,
    modulo_id       UUID NOT NULL REFERENCES modulos(id) ON DELETE CASCADE,
    nome            VARCHAR(200) NOT NULL,
    descricao       TEXT,
    tipo            VARCHAR(30) DEFAULT 'texto', -- texto, video, pdf, apresentacao, link
    conteudo        TEXT, -- texto explicativo ou HTML
    video_url       TEXT,
    arquivo_url     TEXT,
    ordem           INTEGER DEFAULT 0,
    publicado       BOOLEAN DEFAULT FALSE,
    criado_em       TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_aulas_tenant ON aulas(tenant_id);
CREATE INDEX IF NOT EXISTS idx_aulas_modulo ON aulas(modulo_id);

-- ------------------------------------------------------------
-- 12. EXERCICIOS_INTERATIVOS (vinculados a aulas)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS exercicios_interativos (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id   UUID NOT NULL REFERENCES escolas(id) ON DELETE CASCADE,
    aula_id     UUID NOT NULL REFERENCES aulas(id) ON DELETE CASCADE,
    enunciado   TEXT NOT NULL,
    alternativa_a TEXT,
    alternativa_b TEXT,
    alternativa_c TEXT,
    alternativa_d TEXT,
    resposta_correta VARCHAR(1) DEFAULT 'A',
    pontuacao   INTEGER DEFAULT 10,
    criado_em   TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_exercicios_tenant ON exercicios_interativos(tenant_id);
CREATE INDEX IF NOT EXISTS idx_exercicios_aula ON exercicios_interativos(aula_id);

-- Compatibilidade: o serviço de exercícios usa tipo + alternativas (JSONB),
-- mantendo também as colunas alternativa_a..d para dados legados.
ALTER TABLE exercicios_interativos ADD COLUMN IF NOT EXISTS tipo VARCHAR(30) DEFAULT 'multipla_escolha';
ALTER TABLE exercicios_interativos ADD COLUMN IF NOT EXISTS alternativas JSONB DEFAULT '[]';

-- ------------------------------------------------------------
-- 13. ATIVIDADES / TAREFAS
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS atividades (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES escolas(id) ON DELETE CASCADE,
    sala_id         UUID NOT NULL REFERENCES salas_virtuais(id) ON DELETE CASCADE,
    disciplina_id   UUID REFERENCES disciplinas(id) ON DELETE SET NULL,
    titulo          VARCHAR(200) NOT NULL,
    descricao       TEXT,
    tipo            VARCHAR(30) DEFAULT 'tarefa', -- tarefa, prova, questionario
    instrucoes      TEXT,
    prazo_entrega   TIMESTAMP,
    pontuacao_maxima INTEGER DEFAULT 100,
    permite_arquivo BOOLEAN DEFAULT TRUE,
    publicado       BOOLEAN DEFAULT FALSE,
    criado_em       TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_atividades_tenant ON atividades(tenant_id);
CREATE INDEX IF NOT EXISTS idx_atividades_sala ON atividades(sala_id);
CREATE INDEX IF NOT EXISTS idx_atividades_prazo ON atividades(prazo_entrega);

-- ------------------------------------------------------------
-- 14. QUESTOES (banco de questões para provas)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS questoes (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id   UUID NOT NULL REFERENCES escolas(id) ON DELETE CASCADE,
    disciplina_id UUID REFERENCES disciplinas(id) ON DELETE SET NULL,
    enunciado   TEXT NOT NULL,
    tipo        VARCHAR(30) DEFAULT 'multipla_escolha', -- multipla_escolha, verdadeiro_falso, discursiva, associacao, lacuna
    alternativas JSONB DEFAULT '[]',
    resposta_correta TEXT,
    pontuacao   INTEGER DEFAULT 1,
    dificuldade VARCHAR(20) DEFAULT 'medio', -- facil, medio, dificil
    codigo_bncc VARCHAR(20),                 -- Código oficial da BNCC (ex: EM13MAT101)
    origem      VARCHAR(30) DEFAULT 'local', -- local ou bncc_api
    criado_em   TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_questoes_tenant ON questoes(tenant_id);
CREATE INDEX IF NOT EXISTS idx_questoes_disciplina ON questoes(disciplina_id);
CREATE INDEX IF NOT EXISTS idx_questoes_codigo_bncc ON questoes(codigo_bncc);
CREATE INDEX IF NOT EXISTS idx_questoes_origem ON questoes(origem);

-- ------------------------------------------------------------
-- 14.1 GABARITO (resposta correta / multipla resposta por questao)
-- Armazena em JSONB: ["A"] para uma resposta, ou ["A","C"] para multiplas.
-- ------------------------------------------------------------
ALTER TABLE questoes ADD COLUMN IF NOT EXISTS gabarito JSONB DEFAULT '[]';
CREATE INDEX IF NOT EXISTS idx_questoes_gabarito ON questoes(gabarito);

-- ------------------------------------------------------------
-- 14.2 HISTORICO DE ALTERACOES DE GABARITO
-- Registra mudancas do gabarito para fins de auditoria.
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS historico_gabaritos (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id   UUID NOT NULL REFERENCES escolas(id) ON DELETE CASCADE,
    questao_id  UUID NOT NULL REFERENCES questoes(id) ON DELETE CASCADE,
    gabarito    JSONB NOT NULL DEFAULT '[]',
    alterado_por UUID REFERENCES usuarios(id) ON DELETE SET NULL,
    criado_em   TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_historico_gabaritos_tenant ON historico_gabaritos(tenant_id);
CREATE INDEX IF NOT EXISTS idx_historico_gabaritos_questao ON historico_gabaritos(questao_id);

-- ------------------------------------------------------------
-- 15. AVALIACOES (provas montadas a partir de questões)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS avaliacoes (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES escolas(id) ON DELETE CASCADE,
    atividade_id    UUID REFERENCES atividades(id) ON DELETE SET NULL,
    nome            VARCHAR(200) NOT NULL,
    tempo_minutos   INTEGER, -- tempo configurável
    sorteio_questoes BOOLEAN DEFAULT FALSE,
    correcao_automatica BOOLEAN DEFAULT TRUE,
    publicado       BOOLEAN DEFAULT FALSE,
    criado_em       TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_avaliacoes_tenant ON avaliacoes(tenant_id);
CREATE INDEX IF NOT EXISTS idx_avaliacoes_atividade ON avaliacoes(atividade_id);

-- ------------------------------------------------------------
-- 16. AVALIACAO_QUESTOES (questões sorteadas/vinculadas a uma avaliação)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS avaliacao_questoes (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES escolas(id) ON DELETE CASCADE,
    avaliacao_id    UUID NOT NULL REFERENCES avaliacoes(id) ON DELETE CASCADE,
    questao_id      UUID NOT NULL REFERENCES questoes(id) ON DELETE CASCADE,
    ordem           INTEGER DEFAULT 0,
    UNIQUE(avaliacao_id, questao_id, tenant_id)
);

CREATE INDEX IF NOT EXISTS idx_avaliacao_questoes_tenant ON avaliacao_questoes(tenant_id);
CREATE INDEX IF NOT EXISTS idx_avaliacao_questoes_avaliacao ON avaliacao_questoes(avaliacao_id);

-- ------------------------------------------------------------
-- 17. ENTREGAS (aluno entrega atividade)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS entregas (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id   UUID NOT NULL REFERENCES escolas(id) ON DELETE CASCADE,
    atividade_id UUID NOT NULL REFERENCES atividades(id) ON DELETE CASCADE,
    aluno_id    UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    arquivo_url TEXT,
    resposta_texto TEXT,
    data_entrega TIMESTAMP DEFAULT NOW(),
    status      VARCHAR(20) DEFAULT 'entregue', -- pendente, entregue, atrasada, corrigida
    nota        DECIMAL(5,2),
    feedback    TEXT,
    corrigido_por UUID REFERENCES usuarios(id) ON DELETE SET NULL,
    corrigido_em TIMESTAMP,
    UNIQUE(atividade_id, aluno_id, tenant_id)
);

CREATE INDEX IF NOT EXISTS idx_entregas_tenant ON entregas(tenant_id);
CREATE INDEX IF NOT EXISTS idx_entregas_atividade ON entregas(atividade_id);
CREATE INDEX IF NOT EXISTS idx_entregas_aluno ON entregas(aluno_id);
CREATE INDEX IF NOT EXISTS idx_entregas_status ON entregas(status);

-- ------------------------------------------------------------
-- 18. NOTAS
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS notas (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id   UUID NOT NULL REFERENCES escolas(id) ON DELETE CASCADE,
    aluno_id    UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    disciplina_id UUID NOT NULL REFERENCES disciplinas(id) ON DELETE CASCADE,
    avaliacao_id UUID REFERENCES avaliacoes(id) ON DELETE SET NULL,
    valor       DECIMAL(5,2) NOT NULL,
    periodo     VARCHAR(20), -- 1º bimestre, 2º bimestre, etc.
    ano_letivo  INTEGER,
    criado_em   TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notas_tenant ON notas(tenant_id);
CREATE INDEX IF NOT EXISTS idx_notas_aluno ON notas(aluno_id);
CREATE INDEX IF NOT EXISTS idx_notas_disciplina ON notas(disciplina_id);

-- Compatibilidade: bancos já criados antes da coluna ano_letivo.
ALTER TABLE notas ADD COLUMN IF NOT EXISTS ano_letivo INTEGER;

-- ------------------------------------------------------------
-- 19. FREQUENCIAS
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS frequencias (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id   UUID NOT NULL REFERENCES escolas(id) ON DELETE CASCADE,
    aluno_id    UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    turma_id    UUID NOT NULL REFERENCES turmas(id) ON DELETE CASCADE,
    data_aula   DATE NOT NULL,
    presente    BOOLEAN DEFAULT TRUE,
    justificativa TEXT,
    registrado_por UUID REFERENCES usuarios(id) ON DELETE SET NULL,
    UNIQUE(aluno_id, turma_id, data_aula, tenant_id)
);

CREATE INDEX IF NOT EXISTS idx_frequencias_tenant ON frequencias(tenant_id);
CREATE INDEX IF NOT EXISTS idx_frequencias_aluno ON frequencias(aluno_id);
CREATE INDEX IF NOT EXISTS idx_frequencias_data ON frequencias(data_aula);

-- ------------------------------------------------------------
-- 20. MENSAGENS (comunicação interna)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS mensagens (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id   UUID NOT NULL REFERENCES escolas(id) ON DELETE CASCADE,
    remetente_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    destinatario_id UUID REFERENCES usuarios(id) ON DELETE SET NULL, -- NULL = mensagem para turma
    sala_id     UUID REFERENCES salas_virtuais(id) ON DELETE SET NULL,
    assunto     VARCHAR(200),
    conteudo    TEXT NOT NULL,
    anexo_url   TEXT,
    lida        BOOLEAN DEFAULT FALSE,
    enviado_em  TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_mensagens_tenant ON mensagens(tenant_id);
CREATE INDEX IF NOT EXISTS idx_mensagens_destinatario ON mensagens(destinatario_id);
CREATE INDEX IF NOT EXISTS idx_mensagens_enviado ON mensagens(enviado_em);

-- ------------------------------------------------------------
-- 21. NOTIFICAÇÕES
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS notificacoes (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id   UUID NOT NULL REFERENCES escolas(id) ON DELETE CASCADE,
    usuario_id  UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    titulo      VARCHAR(200) NOT NULL,
    conteudo    TEXT,
    tipo        VARCHAR(30) DEFAULT 'info', -- info, aviso, prazo, nota, mensagem
    lida        BOOLEAN DEFAULT FALSE,
    link        VARCHAR(500),
    criado_em   TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notificacoes_tenant ON notificacoes(tenant_id);
CREATE INDEX IF NOT EXISTS idx_notificacoes_usuario ON notificacoes(usuario_id);
CREATE INDEX IF NOT EXISTS idx_notificacoes_lida ON notificacoes(lida);

-- ------------------------------------------------------------
-- 22. CALENDARIO ESCOLAR (eventos)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS eventos_calendario (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id   UUID NOT NULL REFERENCES escolas(id) ON DELETE CASCADE,
    titulo      VARCHAR(200) NOT NULL,
    descricao   TEXT,
    data_inicio TIMESTAMP NOT NULL,
    data_fim    TIMESTAMP,
    tipo        VARCHAR(30) DEFAULT 'aula', -- aula, prova, feriado, reuniao, evento
    sala_id     UUID REFERENCES salas_virtuais(id) ON DELETE SET NULL,
    criado_em   TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_eventos_tenant ON eventos_calendario(tenant_id);
CREATE INDEX IF NOT EXISTS idx_eventos_data ON eventos_calendario(data_inicio);

-- ------------------------------------------------------------
-- 23. CERTIFICADOS
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS certificados (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id   UUID NOT NULL REFERENCES escolas(id) ON DELETE CASCADE,
    aluno_id    UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    curso_nome  VARCHAR(200) NOT NULL,
    carga_horaria INTEGER NOT NULL,
    data_conclusao DATE NOT NULL,
    codigo_validacao VARCHAR(50) UNIQUE NOT NULL,
    pdf_url     TEXT,
    emitido_em  TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_certificados_tenant ON certificados(tenant_id);
CREATE INDEX IF NOT EXISTS idx_certificados_aluno ON certificados(aluno_id);
CREATE INDEX IF NOT EXISTS idx_certificados_validacao ON certificados(codigo_validacao);

-- ------------------------------------------------------------
-- 24. AUDITORIA (registro de ações administrativas)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS auditoria (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id   UUID NOT NULL REFERENCES escolas(id) ON DELETE CASCADE,
    usuario_id  UUID REFERENCES usuarios(id) ON DELETE SET NULL,
    acao        VARCHAR(100) NOT NULL,
    tabela      VARCHAR(50),
    registro_id UUID,
    detalhes    JSONB DEFAULT '{}',
    ip          VARCHAR(45),
    criado_em   TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_auditoria_tenant ON auditoria(tenant_id);
CREATE INDEX IF NOT EXISTS idx_auditoria_usuario ON auditoria(usuario_id);
CREATE INDEX IF NOT EXISTS idx_auditoria_acao ON auditoria(acao);

-- ------------------------------------------------------------
-- 25. CONQUISTAS / GAMIFICAÇÃO
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS conquistas (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id   UUID NOT NULL REFERENCES escolas(id) ON DELETE CASCADE,
    nome        VARCHAR(100) NOT NULL,
    descricao   TEXT,
    icone       VARCHAR(50),
    pontos      INTEGER DEFAULT 0,
    criado_em   TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_conquistas_tenant ON conquistas(tenant_id);

CREATE TABLE IF NOT EXISTS aluno_conquistas (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id   UUID NOT NULL REFERENCES escolas(id) ON DELETE CASCADE,
    aluno_id    UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    conquista_id UUID NOT NULL REFERENCES conquistas(id) ON DELETE CASCADE,
    conquistada_em TIMESTAMP DEFAULT NOW(),
    UNIQUE(aluno_id, conquista_id, tenant_id)
);

CREATE INDEX IF NOT EXISTS idx_aluno_conquistas_tenant ON aluno_conquistas(tenant_id);
CREATE INDEX IF NOT EXISTS idx_aluno_conquistas_aluno ON aluno_conquistas(aluno_id);

-- ------------------------------------------------------------
-- 26. TENTATIVAS DE AVALIAÇÃO (alunos respondendo provas)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS tentativas_avaliacao (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id   UUID NOT NULL REFERENCES escolas(id) ON DELETE CASCADE,
    avaliacao_id UUID NOT NULL REFERENCES avaliacoes(id) ON DELETE CASCADE,
    aluno_id    UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    status      VARCHAR(20) DEFAULT 'em_andamento', -- em_andamento, finalizada
    nota_final  INTEGER,
    started_at  TIMESTAMP DEFAULT NOW(),
    finished_at TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_tentativas_avaliacao_tenant ON tentativas_avaliacao(tenant_id);
CREATE INDEX IF NOT EXISTS idx_tentativas_avaliacao_aluno ON tentativas_avaliacao(aluno_id);
CREATE INDEX IF NOT EXISTS idx_tentativas_avaliacao_avaliacao ON tentativas_avaliacao(avaliacao_id);

-- ------------------------------------------------------------
-- 27. RESPOSTAS DE AVALIAÇÃO (respostas do aluno em cada questão)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS respostas_avaliacao (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id     UUID NOT NULL REFERENCES escolas(id) ON DELETE CASCADE,
    tentativa_id  UUID NOT NULL REFERENCES tentativas_avaliacao(id) ON DELETE CASCADE,
    questao_id    UUID NOT NULL REFERENCES questoes(id) ON DELETE CASCADE,
    resposta      TEXT,
    respondido_em TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_respostas_avaliacao_tenant ON respostas_avaliacao(tenant_id);
CREATE INDEX IF NOT EXISTS idx_respostas_avaliacao_tentativa ON respostas_avaliacao(tentativa_id);
CREATE INDEX IF NOT EXISTS idx_respostas_avaliacao_questao ON respostas_avaliacao(questao_id);

-- ------------------------------------------------------------
-- 28. PROVAS EXTERNAS (ENEM, simulados, provas externas)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS provas_externas (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES escolas(id) ON DELETE CASCADE,
    nome            VARCHAR(200) NOT NULL,
    tipo            VARCHAR(50) NOT NULL,
    data_aplicacao  DATE NOT NULL,
    disciplina      VARCHAR(100),
    total_questoes  INTEGER,
    nota_maxima     DECIMAL(5,2),
    descricao       TEXT,
    ativo           BOOLEAN DEFAULT TRUE,
    criado_em       TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_provas_externas_tenant ON provas_externas(tenant_id);
CREATE INDEX IF NOT EXISTS idx_provas_externas_data ON provas_externas(data_aplicacao);

-- ------------------------------------------------------------
-- 29. RESULTADOS DE PROVAS EXTERNAS
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS resultados_provas_externas (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES escolas(id) ON DELETE CASCADE,
    prova_externa_id UUID NOT NULL REFERENCES provas_externas(id) ON DELETE CASCADE,
    aluno_id        UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    nota_obtida     DECIMAL(5,2),
    nota_maxima     DECIMAL(5,2),
    percentual      DECIMAL(5,2),
    posicao_ranking INTEGER,
    observacoes     TEXT,
    criado_em       TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_resultados_provas_tenant ON resultados_provas_externas(tenant_id);
CREATE INDEX IF NOT EXISTS idx_resultados_provas_aluno ON resultados_provas_externas(aluno_id);
CREATE INDEX IF NOT EXISTS idx_resultados_provas_prova ON resultados_provas_externas(prova_externa_id);

-- ------------------------------------------------------------
-- 30. CADASTRO DE ALUNOS VIA LINK / QR CODE
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS cadastro_aluno_link (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES escolas(id) ON DELETE CASCADE,
    token           VARCHAR(100) UNIQUE NOT NULL,
    qr_code_data    TEXT,
    nome_aluno      VARCHAR(200),
    email_aluno     VARCHAR(200),
    perfil          VARCHAR(30) DEFAULT 'aluno',
    turma_id        UUID REFERENCES turmas(id) ON DELETE SET NULL,
    disciplina_id   UUID REFERENCES disciplinas(id) ON DELETE SET NULL,
    usado           BOOLEAN DEFAULT FALSE,
    usado_em        TIMESTAMP,
    usado_por       UUID REFERENCES usuarios(id) ON DELETE SET NULL,
    expira_em       TIMESTAMP,
    criado_por      UUID REFERENCES usuarios(id) ON DELETE SET NULL,
    criado_em       TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cadastro_aluno_link_tenant ON cadastro_aluno_link(tenant_id);
CREATE INDEX IF NOT EXISTS idx_cadastro_aluno_link_token ON cadastro_aluno_link(token);
CREATE INDEX IF NOT EXISTS idx_cadastro_aluno_link_usado ON cadastro_aluno_link(usado);
CREATE INDEX IF NOT EXISTS idx_cadastro_aluno_link_expira ON cadastro_aluno_link(expira_em);

-- ------------------------------------------------------------
-- 31. BOLETIM ESCOLAR
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS boletim_escolar (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES escolas(id) ON DELETE CASCADE,
    aluno_id        UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    turma_id        UUID REFERENCES turmas(id) ON DELETE SET NULL,
    periodo         VARCHAR(30) NOT NULL,
    ano_letivo      INTEGER NOT NULL,
    media_geral     DECIMAL(5,2),
    frequencia_percentual DECIMAL(5,2),
    status          VARCHAR(20) DEFAULT 'aprovado',
    gerado_em       TIMESTAMP DEFAULT NOW(),
    gerado_por      UUID REFERENCES usuarios(id) ON DELETE SET NULL,
    UNIQUE(aluno_id, periodo, ano_letivo, tenant_id)
);

CREATE INDEX IF NOT EXISTS idx_boletim_tenant ON boletim_escolar(tenant_id);
CREATE INDEX IF NOT EXISTS idx_boletim_aluno ON boletim_escolar(aluno_id);
CREATE INDEX IF NOT EXISTS idx_boletim_periodo ON boletim_escolar(periodo, ano_letivo);

-- ============================================================================
-- COMENTÁRIO: POLÍTICA DE SEGURANÇA (RLS) - Row Level Security
-- Opcional: habilitar RLS no PostgreSQL para isolamento físico no banco
-- ============================================================================
-- ALTER TABLE usuarios ENABLE ROW LEVEL SECURITY;
-- CREATE POLICY usuarios_tenant_isolation ON usuarios
--   USING (tenant_id = current_setting('app.current_tenant_id')::UUID);
-- ============================================================================
