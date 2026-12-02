const express = require('express');
const router = express.Router({ mergeParams: true });
const AulaController = require('../controllers/aulaController');
const { autenticar, autorizar, isolarTenant } = require('../middleware/auth');

// ------------------------------------------------------------
// Listar aulas de um módulo (dentro do tenant do usuário)
// Query: ?publicado=true&busca=frações
// Rota aninhada: GET /modulos/:modulo_id/aulas
// ------------------------------------------------------------
router.get('/', autenticar, isolarTenant, AulaController.listar);

// ------------------------------------------------------------
// Buscar aula pelo ID (dentro do tenant do usuário)
// ------------------------------------------------------------
router.get('/:id', autenticar, isolarTenant, AulaController.buscarPorId);

// ------------------------------------------------------------
// Criar nova aula em um módulo
// Perfis permitidos: admin, coordenador, secretaria, professor
// ------------------------------------------------------------
router.post(
  '/',
  autenticar,
  autorizar(['admin', 'coordenador', 'secretaria', 'professor']),
  isolarTenant,
  AulaController.criar
);

// ------------------------------------------------------------
// Atualizar aula existente (dentro do tenant do usuário)
// ------------------------------------------------------------
router.put(
  '/:id',
  autenticar,
  autorizar(['admin', 'coordenador', 'secretaria', 'professor']),
  isolarTenant,
  AulaController.atualizar
);

// ------------------------------------------------------------
// Despublicar aula (soft delete de visibilidade)
// ------------------------------------------------------------
router.delete(
  '/:id',
  autenticar,
  autorizar(['admin', 'coordenador', 'secretaria', 'professor']),
  isolarTenant,
  AulaController.desativar
);

// ------------------------------------------------------------
// Publicar aula (torna visível para alunos)
// ------------------------------------------------------------
router.post(
  '/:id/publicar',
  autenticar,
  autorizar(['admin', 'coordenador', 'secretaria', 'professor']),
  isolarTenant,
  AulaController.publicar
);

module.exports = router;
