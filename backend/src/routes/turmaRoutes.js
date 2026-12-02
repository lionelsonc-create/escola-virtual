const express = require('express');
const router = express.Router();
const TurmaController = require('../controllers/turmaController');
const { autenticar, autorizar, isolarTenant } = require('../middleware/auth');

// ------------------------------------------------------------
// Listar turmas do tenant do usuário logado
// Query: ?ano_letivo=2026&ativa=true&busca=6º
// ------------------------------------------------------------
router.get('/', autenticar, isolarTenant, TurmaController.listar);

// ------------------------------------------------------------
// Buscar turma pelo ID (dentro do tenant do usuário)
// ------------------------------------------------------------
router.get('/:id', autenticar, isolarTenant, TurmaController.buscarPorId);

// ------------------------------------------------------------
// Criar nova turma (vinculada automaticamente ao tenant do usuário)
// Perfis permitidos: admin, coordenador, secretaria
// ------------------------------------------------------------
router.post(
  '/',
  autenticar,
  autorizar(['admin', 'coordenador', 'secretaria']),
  isolarTenant,
  TurmaController.criar
);

// ------------------------------------------------------------
// Atualizar turma existente (dentro do tenant do usuário)
// ------------------------------------------------------------
router.put(
  '/:id',
  autenticar,
  autorizar(['admin', 'coordenador', 'secretaria']),
  isolarTenant,
  TurmaController.atualizar
);

// ------------------------------------------------------------
// Desativar turma (soft delete) — dentro do tenant do usuário
// ------------------------------------------------------------
router.delete(
  '/:id',
  autenticar,
  autorizar(['admin', 'coordenador', 'secretaria']),
  isolarTenant,
  TurmaController.desativar
);

module.exports = router;
