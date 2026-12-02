const express = require('express');
const router = express.Router({ mergeParams: true });
const RespostaAvaliacaoController = require('../controllers/respostaAvaliacaoController');
const { autenticar, isolarTenant } = require('../middleware/auth');

// ------------------------------------------------------------
// Iniciar tentativa de avaliação
// POST /avaliacoes/:avaliacao_id/tentativas
// ------------------------------------------------------------
router.post(
  '/:avaliacao_id/tentativas',
  autenticar,
  isolarTenant,
  RespostaAvaliacaoController.iniciar
);

// ------------------------------------------------------------
// Salvar resposta de uma questão
// POST /tentativas/:tentativa_id/respostas
// Corpo: { questao_id, resposta }
// ------------------------------------------------------------
router.post(
  '/tentativas/:tentativa_id/respostas',
  autenticar,
  isolarTenant,
  RespostaAvaliacaoController.salvarResposta
);

// ------------------------------------------------------------
// Finalizar tentativa e corrigir automaticamente
// POST /tentativas/:tentativa_id/finalizar
// ------------------------------------------------------------
router.post(
  '/tentativas/:tentativa_id/finalizar',
  autenticar,
  isolarTenant,
  RespostaAvaliacaoController.finalizar
);

// ------------------------------------------------------------
// Buscar resultado de uma tentativa
// GET /tentativas/:tentativa_id/resultado
// ------------------------------------------------------------
router.get(
  '/tentativas/:tentativa_id/resultado',
  autenticar,
  isolarTenant,
  RespostaAvaliacaoController.buscarResultado
);

// ------------------------------------------------------------
// Listar minhas tentativas (aluno)
// GET /aluno/tentativas?avaliacao_id=...
// ------------------------------------------------------------
router.get(
  '/aluno/tentativas',
  autenticar,
  isolarTenant,
  RespostaAvaliacaoController.listarMinhasTentativas
);

// ------------------------------------------------------------
// Listar tentativas de uma avaliação (professor/gestor)
// GET /avaliacoes/:avaliacao_id/tentativas
// Esta rota é montada em /avaliacoes, então o caminho fica /avaliacoes/:avaliacao_id/tentativas
// ------------------------------------------------------------
router.get(
  '/:avaliacao_id/tentativas',
  autenticar,
  isolarTenant,
  RespostaAvaliacaoController.listarTentativasAvaliacao
);

module.exports = router;
