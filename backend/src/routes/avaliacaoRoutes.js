const express = require('express');
const router = express.Router();
const AvaliacaoController = require('../controllers/avaliacaoController');
const { autenticar, autorizar, isolarTenant } = require('../middleware/auth');

// ------------------------------------------------------------
// Listar avaliações do tenant com filtros
// Query: ?publicado=true&atividade_id=...&busca=...
// ------------------------------------------------------------
router.get('/', autenticar, isolarTenant, AvaliacaoController.listar);

// ------------------------------------------------------------
// Buscar avaliação pelo ID (dentro do tenant do usuário)
// ------------------------------------------------------------
router.get('/:id', autenticar, isolarTenant, AvaliacaoController.buscarPorId);

// ------------------------------------------------------------
// Listar questões vinculadas a uma avaliação
// ------------------------------------------------------------
router.get('/:id/questoes', autenticar, isolarTenant, AvaliacaoController.listarQuestoes);

// ------------------------------------------------------------
// Criar nova avaliação vinculada a uma atividade
// Perfis permitidos: admin, coordenador, secretaria, professor
// ------------------------------------------------------------
router.post(
  '/',
  autenticar,
  autorizar(['admin', 'coordenador', 'secretaria', 'professor']),
  isolarTenant,
  AvaliacaoController.criar
);

// ------------------------------------------------------------
// Vincular questões a uma avaliação (ou sortear)
// Body: { questao_ids: [...], sortear: true/false, quantidade: 10 }
// ------------------------------------------------------------
router.post(
  '/:id/vincular-questoes',
  autenticar,
  autorizar(['admin', 'coordenador', 'secretaria', 'professor']),
  isolarTenant,
  AvaliacaoController.vincularQuestoes
);

// ------------------------------------------------------------
// Atualizar avaliação existente (dentro do tenant do usuário)
// ------------------------------------------------------------
router.put(
  '/:id',
  autenticar,
  autorizar(['admin', 'coordenador', 'secretaria', 'professor']),
  isolarTenant,
  AvaliacaoController.atualizar
);

// ------------------------------------------------------------
// Remover avaliação e suas vinculações de questões
// ------------------------------------------------------------
router.delete(
  '/:id',
  autenticar,
  autorizar(['admin', 'coordenador', 'secretaria', 'professor']),
  isolarTenant,
  AvaliacaoController.remover
);

// ------------------------------------------------------------
// Despublicar avaliação (torna invisível para alunos)
// ------------------------------------------------------------
router.delete(
  '/:id/despublicar',
  autenticar,
  autorizar(['admin', 'coordenador', 'secretaria', 'professor']),
  isolarTenant,
  AvaliacaoController.despublicar
);

// ------------------------------------------------------------
// Publicar avaliação (torna visível para alunos)
// ------------------------------------------------------------
router.post(
  '/:id/publicar',
  autenticar,
  autorizar(['admin', 'coordenador', 'secretaria', 'professor']),
  isolarTenant,
  AvaliacaoController.publicar
);

module.exports = router;
