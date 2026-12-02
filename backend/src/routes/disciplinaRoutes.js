const express = require('express');
const router = express.Router();
const DisciplinaController = require('../controllers/disciplinaController');
const { autenticar, autorizar, isolarTenant } = require('../middleware/auth');

// ------------------------------------------------------------
// Listar disciplinas do tenant do usuário logado
// Query: ?ativa=true&busca=matemática
// ------------------------------------------------------------
router.get('/', autenticar, isolarTenant, DisciplinaController.listar);

// ------------------------------------------------------------
// Buscar disciplina pelo ID (dentro do tenant do usuário)
// ------------------------------------------------------------
router.get('/:id', autenticar, isolarTenant, DisciplinaController.buscarPorId);

// ------------------------------------------------------------
// Criar nova disciplina (vinculada automaticamente ao tenant do usuário)
// Perfis permitidos: admin, coordenador, secretaria
// ------------------------------------------------------------
router.post(
  '/',
  autenticar,
  autorizar(['admin', 'coordenador', 'secretaria']),
  isolarTenant,
  DisciplinaController.criar
);

// ------------------------------------------------------------
// Atualizar disciplina existente (dentro do tenant do usuário)
// ------------------------------------------------------------
router.put(
  '/:id',
  autenticar,
  autorizar(['admin', 'coordenador', 'secretaria']),
  isolarTenant,
  DisciplinaController.atualizar
);

// ------------------------------------------------------------
// Desativar disciplina (soft delete) — dentro do tenant do usuário
// ------------------------------------------------------------
router.delete(
  '/:id',
  autenticar,
  autorizar(['admin', 'coordenador', 'secretaria']),
  isolarTenant,
  DisciplinaController.desativar
);

module.exports = router;
