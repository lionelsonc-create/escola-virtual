const express = require('express');
const router = express.Router({ mergeParams: true });
const AtividadeController = require('../controllers/atividadeController');
const { autenticar, autorizar, isolarTenant } = require('../middleware/auth');

// ------------------------------------------------------------
// Listar atividades de uma sala (dentro do tenant do usuário)
// Query: ?tipo=tarefa&publicado=true&busca=matemática
// Rota aninhada: GET /salas/:sala_id/atividades
// ------------------------------------------------------------
router.get('/', autenticar, isolarTenant, AtividadeController.listar);

// ------------------------------------------------------------
// Buscar atividade pelo ID (dentro do tenant do usuário)
// ------------------------------------------------------------
router.get('/:id', autenticar, isolarTenant, AtividadeController.buscarPorId);

// ------------------------------------------------------------
// Criar nova atividade em uma sala
// Perfis permitidos: admin, coordenador, secretaria, professor
// ------------------------------------------------------------
router.post(
  '/',
  autenticar,
  autorizar(['admin', 'coordenador', 'secretaria', 'professor']),
  isolarTenant,
  AtividadeController.criar
);

// ------------------------------------------------------------
// Atualizar atividade existente (dentro do tenant do usuário)
// ------------------------------------------------------------
router.put(
  '/:id',
  autenticar,
  autorizar(['admin', 'coordenador', 'secretaria', 'professor']),
  isolarTenant,
  AtividadeController.atualizar
);

// ------------------------------------------------------------
// Despublicar atividade (soft delete de visibilidade)
// ------------------------------------------------------------
router.delete(
  '/:id',
  autenticar,
  autorizar(['admin', 'coordenador', 'secretaria', 'professor']),
  isolarTenant,
  AtividadeController.desativar
);

// ------------------------------------------------------------
// Publicar atividade (torna visível para alunos)
// ------------------------------------------------------------
router.post(
  '/:id/publicar',
  autenticar,
  autorizar(['admin', 'coordenador', 'secretaria', 'professor']),
  isolarTenant,
  AtividadeController.publicar
);

module.exports = router;
