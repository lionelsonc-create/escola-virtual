const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
require('dotenv').config();

const { query, pool } = require('./db/connection');
const { autenticar, autorizar, isolarTenant } = require('./middleware/auth');
const authRoutes = require('./routes/authRoutes');
const escolaRoutes = require('./routes/escolaRoutes');
const turmaRoutes = require('./routes/turmaRoutes');
const disciplinaRoutes = require('./routes/disciplinaRoutes');
const salaVirtualRoutes = require('./routes/salaVirtualRoutes');
const moduloRoutes = require('./routes/moduloRoutes');
const aulaRoutes = require('./routes/aulaRoutes');
const exercicioInterativoRoutes = require('./routes/exercicioInterativoRoutes');
const atividadeRoutes = require('./routes/atividadeRoutes');
const entregaRoutes = require('./routes/entregaRoutes');
const questaoRoutes = require('./routes/questaoRoutes');
const avaliacaoRoutes = require('./routes/avaliacaoRoutes');
const respostaAvaliacaoRoutes = require('./routes/respostaAvaliacaoRoutes');
const bnccRoutes = require('./routes/bnccRoutes');
const masterRoutes = require('./routes/masterRoutes');
const boletimRoutes = require('./routes/boletimRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const provaExternaRoutes = require('./routes/provaExternaRoutes');
const cadastroAlunoLinkRoutes = require('./routes/cadastroAlunoLinkRoutes');
const alunoRoutes = require('./routes/alunoRoutes');

const app = express();
const PORT = process.env.PORT || 3000;

// Middlewares globais
app.use(helmet());
app.use(cors());
app.use(express.json());

// Health check
app.get('/health', async (req, res) => {
  try {
    await query('SELECT 1');
    res.json({ status: 'ok', banco: 'conectado', serviço: 'escola-virtual-backend' });
  } catch (err) {
    res.status(500).json({ status: 'erro', banco: 'desconectado', detalhe: err.message });
  }
});

// ------------------------------------------------------------
// ROTAS DE ESCOLAS (Tenants) — apenas admin master / super admin
// ------------------------------------------------------------
app.use('/escolas', escolaRoutes);

// ------------------------------------------------------------
// ROTAS DE TURMAS — isolamento multi-tenant por tenant_id
// ------------------------------------------------------------
app.use('/turmas', turmaRoutes);

// ------------------------------------------------------------
// ROTAS DE DISCIPLINAS — isolamento multi-tenant por tenant_id
// ------------------------------------------------------------
app.use('/disciplinas', disciplinaRoutes);

// ------------------------------------------------------------
// ROTAS DE SALAS VIRTUAIS — isolamento multi-tenant por tenant_id
// ------------------------------------------------------------
app.use('/salas', salaVirtualRoutes);

// ------------------------------------------------------------
// ROTAS ANINHADAS: Módulos dentro de salas
// GET /salas/:sala_id/modulos
// ------------------------------------------------------------
app.use('/salas/:sala_id/modulos', moduloRoutes);

// ------------------------------------------------------------
// ROTAS ANINHADAS: Aulas dentro de módulos
// GET /modulos/:modulo_id/aulas
// ------------------------------------------------------------
app.use('/modulos/:modulo_id/aulas', aulaRoutes);

// ------------------------------------------------------------
// ROTAS ANINHADAS: Exercícios dentro de aulas
// GET /aulas/:aula_id/exercicios
// ------------------------------------------------------------
app.use('/aulas/:aula_id/exercicios', exercicioInterativoRoutes);

// ------------------------------------------------------------
// ROTAS DE QUESTÕES (Banco de questões) — isolamento por tenant_id
// ------------------------------------------------------------
app.use('/questoes', questaoRoutes);

// ------------------------------------------------------------
// ROTAS DE AVALIAÇÕES — isolamento por tenant_id
// ------------------------------------------------------------
app.use('/avaliacoes', avaliacaoRoutes);

// ------------------------------------------------------------
// ROTAS ANINHADAS: Tentativas e respostas de avaliação
// Montado em /avaliacoes para gerar /avaliacoes/:avaliacao_id/tentativas
// ------------------------------------------------------------
app.use('/avaliacoes', respostaAvaliacaoRoutes);

// ------------------------------------------------------------
// ROTAS DE INTEGRAÇÃO COM A API BNCC — busca de habilidades oficiais
// ------------------------------------------------------------
app.use('/bncc', bnccRoutes);

// ------------------------------------------------------------
// ROTAS DE BOLETIM ESCOLAR — notas, médias e frequência
// ------------------------------------------------------------
app.use('/boletim', boletimRoutes);

// ------------------------------------------------------------
// ROTAS DE DASHBOARD — métricas para professores e gestores
// ------------------------------------------------------------
app.use('/dashboard', dashboardRoutes);

// ------------------------------------------------------------
// ROTAS DE PROVAS EXTERNAS — ENEM, simulados, vestibulares
// ------------------------------------------------------------
app.use('/provas-externas', provaExternaRoutes);

// ------------------------------------------------------------
// ROTAS DE CADASTRO DE ALUNOS VIA LINK / QR CODE
// ------------------------------------------------------------
app.use('/cadastro-aluno', cadastroAlunoLinkRoutes);

// ------------------------------------------------------------
// ROTAS DE ALUNOS — listagem de matrículas (admin/coordenação)
// ------------------------------------------------------------
app.use('/alunos', alunoRoutes);

// ------------------------------------------------------------
// ROTAS MASTER — desenvolvedor com acesso global a todas as escolas
// ------------------------------------------------------------
app.use('/master', masterRoutes);

// ------------------------------------------------------------
// ROTAS ANINHADAS: Atividades dentro de salas
// GET /salas/:sala_id/atividades
// ------------------------------------------------------------
app.use('/salas/:sala_id/atividades', atividadeRoutes);

// ------------------------------------------------------------
// ROTAS ANINHADAS: Entregas dentro de atividades
// GET /atividades/:atividade_id/entregas
// ------------------------------------------------------------
app.use('/atividades/:atividade_id/entregas', entregaRoutes);

// ------------------------------------------------------------
// ROTAS DE ENTREGAS (topo) — /entregas/minhas, /entregas/pendentes-correcao
// ------------------------------------------------------------
app.use('/entregas', entregaRoutes);

// ------------------------------------------------------------
// ROTA: Perfil do usuário logado (usa tenant_id)
// ------------------------------------------------------------
app.get('/me', autenticar, async (req, res) => {
  res.json({
    usuario: {
      id: req.usuario.id,
      nome: req.usuario.nome,
      email: req.usuario.email,
      perfil: req.usuario.perfil,
    },
    escola: {
      tenant_id: req.tenant_id,
    },
  });
});

// ------------------------------------------------------------
// ROTAS DE AUTENTICAÇÃO
// ------------------------------------------------------------
app.use('/auth', authRoutes);

// ------------------------------------------------------------
// Tratamento de erros 404
// ------------------------------------------------------------
app.use((req, res) => {
  res.status(404).json({ erro: 'Rota não encontrada' });
});

// ------------------------------------------------------------
// Tratamento global de erros
// ------------------------------------------------------------
app.use((err, req, res, next) => {
  console.error('Erro não tratado:', err);
  res.status(500).json({ erro: 'Erro interno do servidor' });
});

// Inicia o servidor apenas se não estiver em teste
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`🚀 Escola Virtual Backend rodando na porta ${PORT}`);
    console.log(`📊 Isolamento multi-tenant ativo (tenant_id por usuário)`);
  });
}

module.exports = app;
