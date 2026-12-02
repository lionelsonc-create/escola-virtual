const express = require('express');
const router = express.Router();
const MasterController = require('../controllers/masterController');
const { autenticar, autorizar } = require('../middleware/auth');

// ------------------------------------------------------------
// MIDDLEWARE: apenas perfil master pode acessar estas rotas
// ------------------------------------------------------------
router.use(autenticar, autorizar(['master']));

// ------------------------------------------------------------
// Listar todas as escolas
// GET /master/escolas
// ------------------------------------------------------------
router.get('/escolas', MasterController.listarEscolas);

// ------------------------------------------------------------
// Buscar escola pelo ID
// GET /master/escolas/:id
// ------------------------------------------------------------
router.get('/escolas/:id', MasterController.buscarEscola);

// ------------------------------------------------------------
// Criar nova escola
// POST /master/escolas
// Corpo: { nome, nome_fantasia, cnpj, email, telefone, endereco, cidade, uf, cep, plano }
// ------------------------------------------------------------
router.post('/escolas', MasterController.criarEscola);

// ------------------------------------------------------------
// Desativar escola
// DELETE /master/escolas/:id
// ------------------------------------------------------------
router.delete('/escolas/:id', MasterController.desativarEscola);

// ------------------------------------------------------------
// Listar usuários de uma escola
// GET /master/escolas/:escolaId/usuarios
// ------------------------------------------------------------
router.get('/escolas/:escolaId/usuarios', MasterController.listarUsuariosDaEscola);

// ------------------------------------------------------------
// Criar usuário em uma escola
// POST /master/escolas/:escolaId/usuarios
// Corpo: { nome, email, senha, perfil }
// Perfis: admin, coordenador, professor, aluno, responsavel, secretaria
// ------------------------------------------------------------
router.post('/escolas/:escolaId/usuarios', MasterController.criarUsuarioEmEscola);

// ------------------------------------------------------------
// Desativar usuário de uma escola
// DELETE /master/escolas/:escolaId/usuarios/:usuarioId
// ------------------------------------------------------------
router.delete('/escolas/:escolaId/usuarios/:usuarioId', MasterController.desativarUsuario);

module.exports = router;
