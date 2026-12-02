const express = require('express');
const router = express.Router({ mergeParams: true });
const ExercicioInterativoController = require('../controllers/exercicioInterativoController');
const { autenticar, autorizar, isolarTenant } = require('../middleware/auth');

// ------------------------------------------------------------
// Listar exercícios de uma aula (dentro do tenant do usuário)
// Rota aninhada: GET /aulas/:aula_id/exercicios
// ------------------------------------------------------------
router.get('/', autenticar, isolarTenant, ExercicioInterativoController.listar);

// ------------------------------------------------------------
// Buscar exercício pelo ID (dentro do tenant do usuário)
// ------------------------------------------------------------
router.get('/:id', autenticar, isolarTenant, ExercicioInterativoController.buscarPorId);

// ------------------------------------------------------------
// Criar novo exercício em uma aula
// Perfis permitidos: admin, coordenador, secretaria, professor
// ------------------------------------------------------------
router.post(
  '/',
  autenticar,
  autorizar(['admin', 'coordenador', 'secretaria', 'professor']),
  isolarTenant,
  ExercicioInterativoController.criar
);

// ------------------------------------------------------------
// Atualizar exercício existente (dentro do tenant do usuário)
// ------------------------------------------------------------
router.put(
  '/:id',
  autenticar,
  autorizar(['admin', 'coordenador', 'secretaria', 'professor']),
  isolarTenant,
  ExercicioInterativoController.atualizar
);

// ------------------------------------------------------------
// Remover exercício — dentro do tenant do usuário
// ------------------------------------------------------------
router.delete(
  '/:id',
  autenticar,
  autorizar(['admin', 'coordenador', 'secretaria', 'professor']),
  isolarTenant,
  ExercicioInterativoController.desativar
);

module.exports = router;
