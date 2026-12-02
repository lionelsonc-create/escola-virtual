const express = require('express');
const router = express.Router();
const BoletimController = require('../controllers/boletimController');
const { autenticar, autorizar, isolarTenant } = require('../middleware/auth');

// ------------------------------------------------------------
// Gerar boletim de aluno
// POST /boletim/gerar
// Perfis: admin, coordenador, secretaria, professor
// ------------------------------------------------------------
router.post(
  '/gerar',
  autenticar,
  autorizar(['admin', 'coordenador', 'secretaria', 'professor']),
  isolarTenant,
  BoletimController.gerar
);

// ------------------------------------------------------------
// Listar boletins de uma turma
// GET /boletim/turma?turma_id=...&periodo=...&ano_letivo=...
// ------------------------------------------------------------
router.get(
  '/turma',
  autenticar,
  isolarTenant,
  BoletimController.listarTurma
);

// ------------------------------------------------------------
// Buscar boletim de um aluno
// GET /boletim/aluno/:aluno_id?periodo=...&ano_letivo=...
// ------------------------------------------------------------
router.get(
  '/aluno/:aluno_id',
  autenticar,
  isolarTenant,
  BoletimController.buscarAluno
);

// ------------------------------------------------------------
// Histórico de boletins de um aluno
// GET /boletim/aluno/:aluno_id/historico
// ------------------------------------------------------------
router.get(
  '/aluno/:aluno_id/historico',
  autenticar,
  isolarTenant,
  BoletimController.historicoAluno
);

// ------------------------------------------------------------
// Relatório consolidado de boletins por turma
// GET /boletim/relatorio/turma?turma_id=...&periodo=...&ano_letivo=...
// ------------------------------------------------------------
router.get(
  '/relatorio/turma',
  autenticar,
  autorizar(['admin', 'coordenador', 'secretaria']),
  isolarTenant,
  BoletimController.relatorioTurma
);

module.exports = router;
