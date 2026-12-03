const express = require('express');
const router = express.Router();
const DashboardController = require('../controllers/dashboardController');
const { autenticar, autorizar, isolarTenant } = require('../middleware/auth');

// ------------------------------------------------------------
// Métricas gerais da escola
// GET /dashboard/metricas-escola
// Perfis: admin, coordenador, secretaria
// ------------------------------------------------------------
router.get(
  '/metricas-escola',
  autenticar,
  autorizar(['admin', 'coordenador', 'secretaria']),
  isolarTenant,
  DashboardController.metricasEscola
);

// ------------------------------------------------------------
// Desempenho por turma
// GET /dashboard/desempenho-turma?turma_id=...&periodo=...&ano_letivo=...
// ------------------------------------------------------------
router.get(
  '/desempenho-turma',
  autenticar,
  isolarTenant,
  DashboardController.desempenhoPorTurma
);

// ------------------------------------------------------------
// Desempenho por disciplina
// GET /dashboard/desempenho-disciplina?disciplina_id=...&periodo=...&ano_letivo=...
// ------------------------------------------------------------
router.get(
  '/desempenho-disciplina',
  autenticar,
  isolarTenant,
  DashboardController.desempenhoPorDisciplina
);

// ------------------------------------------------------------
// Frequência por turma
// GET /dashboard/frequencia-turma?turma_id=...
// ------------------------------------------------------------
router.get(
  '/frequencia-turma',
  autenticar,
  isolarTenant,
  DashboardController.frequenciaPorTurma
);

// ------------------------------------------------------------
// Alunos com desempenho baixo
// GET /dashboard/alunos-desempenho-baixo?limiteMedia=...&periodo=...&ano_letivo=...
// ------------------------------------------------------------
router.get(
  '/alunos-desempenho-baixo',
  autenticar,
  autorizar(['admin', 'coordenador', 'secretaria', 'professor']),
  isolarTenant,
  DashboardController.alunosDesempenhoBaixo
);

// ------------------------------------------------------------
// Evolução de notas (para gráficos)
// GET /dashboard/evolucao-notas?aluno_id=...&disciplina_id=...
// ------------------------------------------------------------
router.get(
  '/evolucao-notas',
  autenticar,
  isolarTenant,
  DashboardController.evolucaoNotas
);

// ------------------------------------------------------------
// Dashboard do professor
// GET /dashboard/professor
// ------------------------------------------------------------
router.get(
  '/professor',
  autenticar,
  autorizar(['admin', 'coordenador', 'secretaria', 'professor']),
  isolarTenant,
  DashboardController.dashboardProfessor
);

// ------------------------------------------------------------
// Desempenho por questao (acertos/erros) - para relatorios de gabarito
// GET /dashboard/desempenho-questao?questao_id=...
// ------------------------------------------------------------
router.get(
  '/desempenho-questao',
  autenticar,
  isolarTenant,
  DashboardController.desempenhoPorQuestao
);

module.exports = router;
