const express = require('express');
const router = express.Router({ mergeParams: true });
const ModuloController = require('../controllers/moduloController');
const { autenticar, autorizar, isolarTenant } = require('../middleware/auth');

// ------------------------------------------------------------
// Listar módulos de uma sala (dentro do tenant do usuário)
// Query: ?ativo=true&busca=matemática
// Rota aninhada: GET /salas/:sala_id/modulos
// ------------------------------------------------------------
router.get('/', autenticar, isolarTenant, ModuloController.listar);

// ------------------------------------------------------------
// Buscar módulo pelo ID (dentro do tenant do usuário)
// ------------------------------------------------------------
router.get('/:id', autenticar, isolarTenant, ModuloController.buscarPorId);

// ------------------------------------------------------------
// Criar novo módulo em uma sala
// Perfis permitidos: admin, coordenador, secretaria, professor
// ------------------------------------------------------------
router.post(
  '/',
  autenticar,
  autorizar(['admin', 'coordenador', 'secretaria', 'professor']),
  isolarTenant,
  ModuloController.criar
);

// ------------------------------------------------------------
// Atualizar módulo existente (dentro do tenant do usuário)
// ------------------------------------------------------------
router.put(
  '/:id',
  autenticar,
  autorizar(['admin', 'coordenador', 'secretaria', 'professor']),
  isolarTenant,
  ModuloController.atualizar
);

// ------------------------------------------------------------
// Desativar módulo (soft delete) — dentro do tenant do usuário
// ------------------------------------------------------------
router.delete(
  '/:id',
  autenticar,
  autorizar(['admin', 'coordenador', 'secretaria', 'professor']),
  isolarTenant,
  ModuloController.desativar
);

module.exports = router;
