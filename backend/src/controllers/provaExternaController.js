const ProvaExternaService = require('../services/provaExternaService');

/**
 * Controller de Provas Externas — ENEM, simulados, vestibulares.
 */
class ProvaExternaController {
  /**
   * GET /provas-externas
   * Lista provas externas do tenant.
   * Query: ?tipo=...&ativo=...
   */
  static async listar(req, res) {
    try {
      const tenant_id = req.tenant_id;
      const { tipo, ativo } = req.query;

      const provas = await ProvaExternaService.listarProvasExternas(tenant_id, {
        tipo,
        ativo,
      });

      return res.json({
        sucesso: true,
        dados: provas,
        total: provas.length,
      });
    } catch (err) {
      console.error('Erro ao listar provas externas:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao listar provas externas',
      });
    }
  }

  /**
   * GET /provas-externas/:id
   * Busca uma prova externa pelo ID.
   */
  static async buscarPorId(req, res) {
    try {
      const { id } = req.params;
      const tenant_id = req.tenant_id;

      const prova = await ProvaExternaService.buscarProvaExternaPorId(id, tenant_id);

      if (!prova) {
        return res.status(404).json({
          sucesso: false,
          erro: 'Prova externa não encontrada',
        });
      }

      return res.json({
        sucesso: true,
        dados: prova,
      });
    } catch (err) {
      console.error('Erro ao buscar prova externa:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao buscar prova externa',
      });
    }
  }

  /**
   * POST /provas-externas
   * Cria uma nova prova externa.
   * Corpo: { nome, tipo, data_aplicacao, disciplina, total_questoes, nota_maxima, descricao }
   */
  static async criar(req, res) {
    try {
      const tenant_id = req.tenant_id;
      const { nome, tipo, data_aplicacao, disciplina, total_questoes, nota_maxima, descricao } = req.body;

      if (!nome || !tipo || !data_aplicacao) {
        return res.status(400).json({
          sucesso: false,
          erro: 'Campos obrigatórios: nome, tipo, data_aplicacao',
        });
      }

      const prova = await ProvaExternaService.criarProvaExterna(tenant_id, {
        nome, tipo, data_aplicacao, disciplina, total_questoes, nota_maxima, descricao,
      });

      return res.status(201).json({
        sucesso: true,
        mensagem: 'Prova externa criada com sucesso',
        dados: prova,
      });
    } catch (err) {
      console.error('Erro ao criar prova externa:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao criar prova externa',
      });
    }
  }

  /**
   * POST /provas-externas/resultado
   * Registra resultado de prova externa para um aluno.
   * Corpo: { prova_externa_id, aluno_id, nota_obtida, posicao_ranking, observacoes }
   */
  static async registrarResultado(req, res) {
    try {
      const tenant_id = req.tenant_id;
      const { prova_externa_id, aluno_id, nota_obtida, posicao_ranking, observacoes } = req.body;

      if (!prova_externa_id || !aluno_id) {
        return res.status(400).json({
          sucesso: false,
          erro: 'Campos obrigatórios: prova_externa_id, aluno_id',
        });
      }

      const resultado = await ProvaExternaService.registrarResultado(tenant_id, {
        prova_externa_id, aluno_id, nota_obtida, posicao_ranking, observacoes,
      });

      return res.status(201).json({
        sucesso: true,
        mensagem: 'Resultado registrado com sucesso',
        dados: resultado,
      });
    } catch (err) {
      console.error('Erro ao registrar resultado:', err.message);

      if (err.message.includes('não encontrada')) {
        return res.status(404).json({
          sucesso: false,
          erro: err.message,
        });
      }

      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao registrar resultado',
      });
    }
  }

  /**
   * GET /provas-externas/:id/resultados
   * Lista resultados de uma prova externa.
   */
  static async listarResultadosProva(req, res) {
    try {
      const { id } = req.params;
      const tenant_id = req.tenant_id;

      const resultados = await ProvaExternaService.listarResultadosProva(tenant_id, id);

      return res.json({
        sucesso: true,
        dados: resultados,
        total: resultados.length,
      });
    } catch (err) {
      console.error('Erro ao listar resultados da prova:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao listar resultados',
      });
    }
  }

  /**
   * GET /provas-externas/aluno/:aluno_id/resultados
   * Resultados de provas externas por aluno.
   */
  static async resultadosPorAluno(req, res) {
    try {
      const { aluno_id } = req.params;
      const tenant_id = req.tenant_id;

      const resultados = await ProvaExternaService.resultadosPorAluno(tenant_id, aluno_id);

      return res.json({
        sucesso: true,
        dados: resultados,
        total: resultados.length,
      });
    } catch (err) {
      console.error('Erro ao listar resultados do aluno:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao listar resultados do aluno',
      });
    }
  }

  /**
   * GET /provas-externas/estatisticas
   * Estatísticas de provas externas da escola.
   */
  static async estatisticas(req, res) {
    try {
      const tenant_id = req.tenant_id;

      const estatisticas = await ProvaExternaService.estatisticasProvasExternas(tenant_id);

      return res.json({
        sucesso: true,
        dados: estatisticas,
      });
    } catch (err) {
      console.error('Erro ao obter estatísticas de provas externas:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao obter estatísticas',
      });
    }
  }
}

module.exports = ProvaExternaController;
