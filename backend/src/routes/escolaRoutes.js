const express = require('express');
const router = express.Router();
const EscolaController = require('../controllers/escolaController');
const { autenticar, autorizar } = require('../middleware/auth');

// ------------------------------------------------------------
// Listar todas as escolas (apenas admin master / super admin)
// ------------------------------------------------------------
router.get('/', autenticar, autorizar(['admin']), EscolaController.listar);

// ------------------------------------------------------------
// Buscar escola pelo ID
// ------------------------------------------------------------
router.get('/:id', autenticar, autorizar(['admin']), EscolaController.buscarPorId);

// ------------------------------------------------------------
// Criar uma nova escola (apenas admin master)
// ------------------------------------------------------------
router.post('/', autenticar, autorizar(['admin']), EscolaController.criar);

// ------------------------------------------------------------
// Atualizar escola existente (apenas admin master)
// ------------------------------------------------------------
router.put('/:id', autenticar, autorizar(['admin']), EscolaController.atualizar);

// ------------------------------------------------------------
// Desativar escola (soft delete) — apenas admin master
// ------------------------------------------------------------
router.delete('/:id', autenticar, autorizar(['admin']), EscolaController.desativar);

module.exports = router;
