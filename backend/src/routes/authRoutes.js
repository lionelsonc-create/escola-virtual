const express = require('express');
const router = express.Router();
const AuthController = require('../controllers/authController');
const { autenticar } = require('../middleware/auth');

// ------------------------------------------------------------
// Cadastro de usuário (público — exige escolha da escola/tenant)
// Corpo: { nome, email, senha, perfil, tenant_id }
// ------------------------------------------------------------
router.post('/cadastrar', AuthController.cadastrar);

// ------------------------------------------------------------
// Login — retorna JWT com tenant_id
// Corpo: { email, senha, tenant_id }
// ------------------------------------------------------------
router.post('/login', AuthController.login);

// ------------------------------------------------------------
// Perfil do usuário logado (requer autenticação)
// Header: Authorization: Bearer <token>
// ------------------------------------------------------------
router.get('/perfil', autenticar, AuthController.perfil);

// ------------------------------------------------------------
// Verificar sessão/token
// Pode enviar no corpo { token } ou header Authorization
// ------------------------------------------------------------
router.post('/verificar', AuthController.verificar);

// ------------------------------------------------------------
// Listar perfis disponíveis para cadastro
// ------------------------------------------------------------
router.get('/perfis', AuthController.listarPerfis);

// ------------------------------------------------------------
// Listar escolas disponíveis (para escolha de tenant no cadastro)
// ------------------------------------------------------------
router.get('/escolas', AuthController.listarEscolas);

module.exports = router;
