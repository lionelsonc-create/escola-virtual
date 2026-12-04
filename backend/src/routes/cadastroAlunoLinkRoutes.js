const express = require('express');
const router = express.Router();
const CadastroAlunoLinkController = require('../controllers/cadastroAlunoLinkController');
const { autenticar, autorizar, isolarTenant } = require('../middleware/auth');

// ------------------------------------------------------------
// Criar link de convite para aluno
// POST /cadastro-aluno/link
// Perfis: admin, coordenador, secretaria
// ------------------------------------------------------------
router.post(
  '/link',
  autenticar,
  autorizar(['admin', 'coordenador', 'secretaria']),
  isolarTenant,
  CadastroAlunoLinkController.criarLink
);

// ------------------------------------------------------------
// Listar links de convite
// GET /cadastro-aluno/links?usado=true/false
// Perfis: admin, coordenador, secretaria
// ------------------------------------------------------------
router.get(
  '/links',
  autenticar,
  autorizar(['admin', 'coordenador', 'secretaria']),
  isolarTenant,
  CadastroAlunoLinkController.listarLinks
);

// ------------------------------------------------------------
// Validar token de link (PÚBLICO — aluno acessa o link)
// GET /cadastro-aluno/validar/:token
// ------------------------------------------------------------
router.get(
  '/validar/:token',
  CadastroAlunoLinkController.validarToken
);

// ------------------------------------------------------------
// Cadastrar aluno a partir do link (PÚBLICO)
// POST /cadastro-aluno/registrar/:token
// Corpo: { nome?, email?, senha }
// ------------------------------------------------------------
router.post(
  '/registrar/:token',
  CadastroAlunoLinkController.registrarAluno
);

// ------------------------------------------------------------
// Gerar QR code (PÚBLICO — para exibição/impressão)
// GET /cadastro-aluno/qrcode/:token
// ------------------------------------------------------------
router.get(
  '/qrcode/:token',
  CadastroAlunoLinkController.gerarQRCode
);

// ------------------------------------------------------------
// Marcar link como usado após cadastro
// POST /cadastro-aluno/link/:token/usar
// ------------------------------------------------------------
router.post(
  '/link/:token/usar',
  autenticar,
  isolarTenant,
  CadastroAlunoLinkController.marcarComoUsado
);

// ------------------------------------------------------------
// Estatísticas de links
// GET /cadastro-aluno/estatisticas
// Perfis: admin, coordenador, secretaria
// ------------------------------------------------------------
router.get(
  '/estatisticas',
  autenticar,
  autorizar(['admin', 'coordenador', 'secretaria']),
  isolarTenant,
  CadastroAlunoLinkController.estatisticas
);

module.exports = router;
