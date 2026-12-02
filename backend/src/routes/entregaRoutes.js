const express = require('express');
const router = express.Router({ mergeParams: true });
const EntregaController = require('../controllers/entregaController');
const { autenticar, autorizar, isolarTenant } = require('../middleware/auth');

// ------------------------------------------------------------
// Listar entregas de uma atividade (dentro do tenant do usuário)
// Query: ?status=entregue&aluno_id=...
// Rota aninhada: GET /atividades/:atividade_id/entregas
// ------------------------------------------------------------
router.get('/', autenticar, isolarTenant, EntregaController.listar);

// ------------------------------------------------------------
// Buscar entrega pelo ID (dentro do tenant do usuário)
// ------------------------------------------------------------
router.get('/:id', autenticar, isolarTenant, EntregaController.buscarPorId);

// ------------------------------------------------------------
// Criar ou atualizar entrega de aluno
// Alunos entregam para si mesmos; professores podem entregar para alunos
// Rota aninhada: POST /atividades/:atividade_id/entregas
// ------------------------------------------------------------
router.post('/', autenticar, isolarTenant, EntregaController.criar);

// ------------------------------------------------------------
// Minhas entregas (aluno vê suas próprias entregas)
// Query: ?status=entregue
// ------------------------------------------------------------
router.get('/minhas', autenticar, isolarTenant, EntregaController.listarMinhas);

// ------------------------------------------------------------
// Entregas pendentes de correção (professor/admin/coordenador/secretaria)
// ------------------------------------------------------------
router.get(
  '/pendentes-correcao',
  autenticar,
  isolarTenant,
  EntregaController.listarPendentesCorrecao
);

// ------------------------------------------------------------
// Corrigir entrega (nota + feedback)
// PUT /entregas/:id/corrigir
// ------------------------------------------------------------
router.put(
  '/:id/corrigir',
  autenticar,
  isolarTenant,
  EntregaController.corrigir
);

module.exports = router;
