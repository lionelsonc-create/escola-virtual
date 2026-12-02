const express = require('express');
const router = express.Router();
const QuestaoController = require('../controllers/questaoController');
const { autenticar, autorizar, isolarTenant } = require('../middleware/auth');

// ------------------------------------------------------------
// Listar questões do tenant com filtros
// Query: ?disciplina_id=...&tipo=multipla_escolha&dificuldade=medio&busca=...
// ------------------------------------------------------------
router.get('/', autenticar, isolarTenant, QuestaoController.listar);

// ------------------------------------------------------------
// Buscar questão pelo ID (dentro do tenant do usuário)
// ------------------------------------------------------------
router.get('/:id', autenticar, isolarTenant, QuestaoController.buscarPorId);

// ------------------------------------------------------------
// Criar nova questão
// Perfis permitidos: admin, coordenador, secretaria, professor
// ------------------------------------------------------------
router.post(
  '/',
  autenticar,
  autorizar(['admin', 'coordenador', 'secretaria', 'professor']),
  isolarTenant,
  QuestaoController.criar
);

// ------------------------------------------------------------
// Atualizar questão existente (dentro do tenant do usuário)
// ------------------------------------------------------------
router.put(
  '/:id',
  autenticar,
  autorizar(['admin', 'coordenador', 'secretaria', 'professor']),
  isolarTenant,
  QuestaoController.atualizar
);

// ------------------------------------------------------------
// Remover questão — dentro do tenant do usuário
// ------------------------------------------------------------
router.delete(
  '/:id',
  autenticar,
  autorizar(['admin', 'coordenador', 'secretaria', 'professor']),
  isolarTenant,
  QuestaoController.remover
);

// ------------------------------------------------------------
// Sortear questões aleatórias para montar uma prova
// Body: { quantidade, disciplina_id, tipo, dificuldade }
// ------------------------------------------------------------
router.post(
  '/sortear',
  autenticar,
  isolarTenant,
  QuestaoController.sortear
);

module.exports = router;
