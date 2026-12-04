const express = require('express');
const router = express.Router();
const AlunoController = require('../controllers/alunoController');
const { autenticar, autorizar, isolarTenant } = require('../middleware/auth');

// ------------------------------------------------------------
// Listar alunos do tenant (com turmas/matrículas)
// GET /alunos
// Perfis: admin, coordenador, secretaria
// ------------------------------------------------------------
router.get(
  '/',
  autenticar,
  autorizar(['admin', 'coordenador', 'secretaria']),
  isolarTenant,
  AlunoController.listar
);

module.exports = router;
