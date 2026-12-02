const express = require('express');
const router = express.Router();
const SalaVirtualController = require('../controllers/salaVirtualController');
const { autenticar, autorizar, isolarTenant } = require('../middleware/auth');

// ------------------------------------------------------------
// Listar salas virtuais do tenant do usuário logado
// Query: ?ativa=true&busca=matemática&disciplina_id=...&turma_id=...&professor_id=...
// ------------------------------------------------------------
router.get('/', autenticar, isolarTenant, SalaVirtualController.listar);

// ------------------------------------------------------------
// Buscar sala pelo ID (dentro do tenant do usuário)
// ------------------------------------------------------------
router.get('/:id', autenticar, isolarTenant, SalaVirtualController.buscarPorId);

// ------------------------------------------------------------
// Buscar sala pelo código externo (para alunos entrarem)
// Não requer autenticação de tenant (código é único globalmente)
// ------------------------------------------------------------
router.get('/codigo/:codigo_externo', SalaVirtualController.buscarPorCodigo);

// ------------------------------------------------------------
// Criar nova sala virtual (vinculada ao tenant do usuário)
// Perfis permitidos: admin, coordenador, secretaria, professor
// ------------------------------------------------------------
router.post(
  '/',
  autenticar,
  autorizar(['admin', 'coordenador', 'secretaria', 'professor']),
  isolarTenant,
  SalaVirtualController.criar
);

// ------------------------------------------------------------
// Atualizar sala existente (dentro do tenant do usuário)
// ------------------------------------------------------------
router.put(
  '/:id',
  autenticar,
  autorizar(['admin', 'coordenador', 'secretaria', 'professor']),
  isolarTenant,
  SalaVirtualController.atualizar
);

// ------------------------------------------------------------
// Desativar sala (soft delete) — dentro do tenant do usuário
// ------------------------------------------------------------
router.delete(
  '/:id',
  autenticar,
  autorizar(['admin', 'coordenador', 'secretaria', 'professor']),
  isolarTenant,
  SalaVirtualController.desativar
);

module.exports = router;
