const express = require('express');
const router = express.Router({ mergeParams: true });
const EntregaController = require('../controllers/entregaController');
const { autenticar, isolarTenant } = require('../middleware/auth');

// ------------------------------------------------------------
// Listar entregas de uma atividade (dentro do tenant do usuário)
// Query: ?status=entregue&aluno_id=...
// Rota aninhada: GET /atividades/:atividade_id/entregas
// ------------------------------------------------------------
router.get('/', autenticar, isolarTenant, EntregaController.listar);

// ------------------------------------------------------------
// Minhas entregas (aluno vê suas próprias entregas)
// GET /entregas/minhas
// (também acessível como /atividades/:atividade_id/entregas/minhas)
// ------------------------------------------------------------
router.get('/minhas', autenticar, isolarTenant, EntregaController.listarMinhas);

// ------------------------------------------------------------
// Entregas pendentes de correção (professor/admin/coordenador/secretaria)
// GET /entregas/pendentes-correcao
// (também acessível como /atividades/:atividade_id/entregas/pendentes-correcao)
// ------------------------------------------------------------
router.get(
  '/pendentes-correcao',
  autenticar,
  isolarTenant,
  EntregaController.listarPendentesCorrecao
);

// ------------------------------------------------------------
// Buscar entrega pelo ID (dentro do tenant do usuário)
// IMPORTANTE: deve vir depois das rotas estáticas acima.
// ------------------------------------------------------------
router.get('/:id', autenticar, isolarTenant, EntregaController.buscarPorId);

// ------------------------------------------------------------
// Criar ou atualizar entrega de aluno
// Alunos entregam para si mesmos; professores podem entregar para alunos
// Rota aninhada: POST /atividades/:atividade_id/entregas
// ------------------------------------------------------------
router.post('/', autenticar, isolarTenant, EntregaController.criar);

// ------------------------------------------------------------
// Corrigir entrega (nota + feedback)
// PUT /entregas/:id/corrigir
// ------------------------------------------------------------
router.put('/:id/corrigir', autenticar, isolarTenant, EntregaController.corrigir);

module.exports = router;
