const express = require('express');
const router = express.Router();
const BNCCController = require('../controllers/bnccController');
const { autenticar, autorizar, isolarTenant } = require('../middleware/auth');

// ------------------------------------------------------------
// Consultar habilidade BNCC pelo código
// GET /bncc/habilidade/:codigo
// ------------------------------------------------------------
router.get(
  '/habilidade/:codigo',
  autenticar,
  isolarTenant,
  BNCCController.consultarHabilidade
);

// ------------------------------------------------------------
// Buscar habilidades BNCC por tema (busca semântica)
// POST /bncc/buscar
// Corpo: { tema: "volume" }
// ------------------------------------------------------------
router.post(
  '/buscar',
  autenticar,
  isolarTenant,
  BNCCController.buscarPorTema
);

// ------------------------------------------------------------
// Importar habilidades BNCC como questões locais
// POST /bncc/importar-questoes
// Corpo: { tema: "volume" }
// Perfis permitidos: admin, coordenador, secretaria, professor
// ------------------------------------------------------------
router.post(
  '/importar-questoes',
  autenticar,
  autorizar(['admin', 'coordenador', 'secretaria', 'professor']),
  isolarTenant,
  BNCCController.importarQuestoes
);

module.exports = router;
