const express = require('express');
const router = express.Router();
const ProvaExternaController = require('../controllers/provaExternaController');
const { autenticar, autorizar, isolarTenant } = require('../middleware/auth');

// ------------------------------------------------------------
// Listar provas externas
// GET /provas-externas?tipo=...&ativo=...
// ------------------------------------------------------------
router.get(
  '/',
  autenticar,
  isolarTenant,
  ProvaExternaController.listar
);

// ------------------------------------------------------------
// Buscar prova externa pelo ID
// GET /provas-externas/:id
// ------------------------------------------------------------
router.get(
  '/:id',
  autenticar,
  isolarTenant,
  ProvaExternaController.buscarPorId
);

// ------------------------------------------------------------
// Criar nova prova externa
// POST /provas-externas
// Perfis: admin, coordenador, secretaria, professor
// ------------------------------------------------------------
router.post(
  '/',
  autenticar,
  autorizar(['admin', 'coordenador', 'secretaria', 'professor']),
  isolarTenant,
  ProvaExternaController.criar
);

// ------------------------------------------------------------
// Registrar resultado de prova externa
// POST /provas-externas/resultado
// Perfis: admin, coordenador, secretaria, professor
// ------------------------------------------------------------
router.post(
  '/resultado',
  autenticar,
  autorizar(['admin', 'coordenador', 'secretaria', 'professor']),
  isolarTenant,
  ProvaExternaController.registrarResultado
);

// ------------------------------------------------------------
// Listar resultados de uma prova externa
// GET /provas-externas/:id/resultados
// ------------------------------------------------------------
router.get(
  '/:id/resultados',
  autenticar,
  isolarTenant,
  ProvaExternaController.listarResultadosProva
);

// ------------------------------------------------------------
// Resultados de provas externas por aluno
// GET /provas-externas/aluno/:aluno_id/resultados
// ------------------------------------------------------------
router.get(
  '/aluno/:aluno_id/resultados',
  autenticar,
  isolarTenant,
  ProvaExternaController.resultadosPorAluno
);

// ------------------------------------------------------------
// Estatísticas de provas externas
// GET /provas-externas/estatisticas
// ------------------------------------------------------------
router.get(
  '/estatisticas',
  autenticar,
  isolarTenant,
  ProvaExternaController.estatisticas
);

module.exports = router;
