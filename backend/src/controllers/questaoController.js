const QuestaoService = require('../services/questaoService');

/**
 * Controller de Questões — recebe requisições HTTP e delega ao serviço.
 * Isolamento: todas as operações usam o tenant_id do usuário autenticado.
 */
class QuestaoController {
  /**
   * GET /questoes
   * Lista questões do tenant com filtros opcionais.
   * Query: ?disciplina_id=...&tipo=multipla_escolha&dificuldade=medio&busca=...
   */
  static async listar(req, res) {
    try {
      const tenant_id = req.tenant_id;
      const { disciplina_id, tipo, dificuldade, busca } = req.query;

      const questoes = await QuestaoService.listarQuestoes(tenant_id, {
        disciplina_id,
        tipo,
        dificuldade,
        busca,
      });

      return res.json({
        sucesso: true,
        dados: questoes,
        total: questoes.length,
        tenant_id,
      });
    } catch (err) {
      console.error('Erro ao listar questões:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao listar questões',
      });
    }
  }

  /**
   * GET /questoes/:id
   * Busca uma questão pelo ID dentro do tenant do usuário.
   */
  static async buscarPorId(req, res) {
    try {
      const { id } = req.params;
      const tenant_id = req.tenant_id;

      const questao = await QuestaoService.buscarQuestaoPorId(id, tenant_id);

      if (!questao) {
        return res.status(404).json({
          sucesso: false,
          erro: 'Questão não encontrada',
        });
      }

      return res.json({
        sucesso: true,
        dados: questao,
      });
    } catch (err) {
      console.error('Erro ao buscar questão:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao buscar questão',
      });
    }
  }

  /**
   * POST /questoes
   * Cria uma nova questão vinculada a uma disciplina (opcional).
   */
  static async criar(req, res) {
    try {
      const tenant_id = req.tenant_id;
      const { disciplina_id, enunciado, tipo, alternativas, resposta_correta, gabarito, pontuacao, dificuldade } = req.body;

      if (!enunciado) {
        return res.status(400).json({
          sucesso: false,
          erro: 'Campo obrigatório: enunciado',
        });
      }

      const questao = await QuestaoService.criarQuestao(tenant_id, {
        disciplina_id,
        enunciado,
        tipo,
        alternativas,
        resposta_correta,
        gabarito,
        pontuacao,
        dificuldade,
      });

      return res.status(201).json({
        sucesso: true,
        mensagem: 'Questão criada com sucesso',
        dados: questao,
      });
    } catch (err) {
      console.error('Erro ao criar questão:', err.message);

      if (err.message.includes('não encontrada') || err.message.includes('obrigatório')) {
        return res.status(400).json({
          sucesso: false,
          erro: err.message,
        });
      }

      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao criar questão',
      });
    }
  }

  /**
   * PUT /questoes/:id
   * Atualiza uma questão existente dentro do tenant.
   */
  static async atualizar(req, res) {
    try {
      const { id } = req.params;
      const tenant_id = req.tenant_id;

      const questao = await QuestaoService.atualizarQuestao(id, tenant_id, req.body, req.usuario?.id);

      if (!questao) {
        return res.status(404).json({
          sucesso: false,
          erro: 'Questão não encontrada',
        });
      }

      return res.json({
        sucesso: true,
        mensagem: 'Questão atualizada com sucesso',
        dados: questao,
      });
    } catch (err) {
      console.error('Erro ao atualizar questão:', err.message);

      if (err.message.includes('Nenhum campo') || err.message.includes('não encontrada')) {
        return res.status(400).json({
          sucesso: false,
          erro: err.message,
        });
      }

      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao atualizar questão',
      });
    }
  }

  /**
   * DELETE /questoes/:id
   * Remove uma questão dentro do tenant.
   */
  static async remover(req, res) {
    try {
      const { id } = req.params;
      const tenant_id = req.tenant_id;

      const questao = await QuestaoService.removerQuestao(id, tenant_id);

      if (!questao) {
        return res.status(404).json({
          sucesso: false,
          erro: 'Questão não encontrada',
        });
      }

      return res.json({
        sucesso: true,
        mensagem: 'Questão removida com sucesso',
        dados: questao,
      });
    } catch (err) {
      console.error('Erro ao remover questão:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao remover questão',
      });
    }
  }

  /**
   * POST /questoes/sortear
   * Sorteia questões aleatórias para montar uma prova.
   * Body: { quantidade, disciplina_id, tipo, dificuldade }
   */
  static async sortear(req, res) {
    try {
      const tenant_id = req.tenant_id;
      const { quantidade, disciplina_id, tipo, dificuldade } = req.body;

      if (!quantidade || quantidade < 1 || quantidade > 100) {
        return res.status(400).json({
          sucesso: false,
          erro: 'Informe a quantidade de questões (1 a 100)',
        });
      }

      const questoes = await QuestaoService.sortearQuestoes(tenant_id, {
        quantidade,
        disciplina_id,
        tipo,
        dificuldade,
      });

      return res.json({
        sucesso: true,
        dados: questoes,
        total: questoes.length,
        tenant_id,
      });
    } catch (err) {
      console.error('Erro ao sortear questões:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao sortear questões',
      });
    }
  }
}

module.exports = QuestaoController;
