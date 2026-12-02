const AvaliacaoService = require('../services/avaliacaoService');

/**
 * Controller de Avaliações — recebe requisições HTTP e delega ao serviço.
 * Isolamento: todas as operações usam o tenant_id do usuário autenticado.
 */
class AvaliacaoController {
  /**
   * GET /avaliacoes
   * Lista avaliações do tenant com filtros opcionais.
   * Query: ?publicado=true&atividade_id=...&busca=...
   */
  static async listar(req, res) {
    try {
      const tenant_id = req.tenant_id;
      const { publicado, atividade_id, busca } = req.query;

      const avaliacoes = await AvaliacaoService.listarAvaliacoes(tenant_id, {
        publicado,
        atividade_id,
        busca,
      });

      return res.json({
        sucesso: true,
        dados: avaliacoes,
        total: avaliacoes.length,
        tenant_id,
      });
    } catch (err) {
      console.error('Erro ao listar avaliações:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao listar avaliações',
      });
    }
  }

  /**
   * GET /avaliacoes/:id
   * Busca uma avaliação pelo ID dentro do tenant do usuário.
   */
  static async buscarPorId(req, res) {
    try {
      const { id } = req.params;
      const tenant_id = req.tenant_id;

      const avaliacao = await AvaliacaoService.buscarAvaliacaoPorId(id, tenant_id);

      if (!avaliacao) {
        return res.status(404).json({
          sucesso: false,
          erro: 'Avaliação não encontrada',
        });
      }

      return res.json({
        sucesso: true,
        dados: avaliacao,
      });
    } catch (err) {
      console.error('Erro ao buscar avaliação:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao buscar avaliação',
      });
    }
  }

  /**
   * GET /avaliacoes/:id/questoes
   * Lista questões vinculadas a uma avaliação.
   */
  static async listarQuestoes(req, res) {
    try {
      const { id } = req.params;
      const tenant_id = req.tenant_id;

      const questoes = await AvaliacaoService.listarQuestoesDaAvaliacao(id, tenant_id);

      return res.json({
        sucesso: true,
        dados: questoes,
        total: questoes.length,
        avaliacao_id: id,
        tenant_id,
      });
    } catch (err) {
      console.error('Erro ao listar questões da avaliação:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao listar questões da avaliação',
      });
    }
  }

  /**
   * POST /avaliacoes
   * Cria uma nova avaliação vinculada a uma atividade.
   */
  static async criar(req, res) {
    try {
      const tenant_id = req.tenant_id;
      const { atividade_id, nome, tempo_minutos, sorteio_questoes, correcao_automatica } = req.body;

      if (!atividade_id || !nome) {
        return res.status(400).json({
          sucesso: false,
          erro: 'Campos obrigatórios: atividade_id, nome',
        });
      }

      const avaliacao = await AvaliacaoService.criarAvaliacao(tenant_id, {
        atividade_id,
        nome,
        tempo_minutos,
        sorteio_questoes,
        correcao_automatica,
      });

      return res.status(201).json({
        sucesso: true,
        mensagem: 'Avaliação criada com sucesso',
        dados: avaliacao,
      });
    } catch (err) {
      console.error('Erro ao criar avaliação:', err.message);

      if (err.message.includes('não encontrada') || err.message.includes('obrigatório')) {
        return res.status(400).json({
          sucesso: false,
          erro: err.message,
        });
      }

      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao criar avaliação',
      });
    }
  }

  /**
   * POST /avaliacoes/:id/vincular-questoes
   * Vincula questões a uma avaliação (ou sorteia se sorteio_questoes=true).
   * Body: { questao_ids: [...], sortear: true/false, quantidade: 10 }
   */
  static async vincularQuestoes(req, res) {
    try {
      const { id } = req.params;
      const tenant_id = req.tenant_id;
      const { questao_ids, sortear, quantidade } = req.body;

      const resultado = await AvaliacaoService.vincularQuestoes(id, tenant_id, {
        questao_ids,
        sortear,
        quantidade,
      });

      return res.json({
        sucesso: true,
        mensagem: 'Questões vinculadas com sucesso',
        dados: resultado,
      });
    } catch (err) {
      console.error('Erro ao vincular questões:', err.message);

      if (
        err.message.includes('não encontrada') ||
        err.message.includes('Informe')
      ) {
        return res.status(400).json({
          sucesso: false,
          erro: err.message,
        });
      }

      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao vincular questões',
      });
    }
  }

  /**
   * PUT /avaliacoes/:id
   * Atualiza uma avaliação existente dentro do tenant.
   */
  static async atualizar(req, res) {
    try {
      const { id } = req.params;
      const tenant_id = req.tenant_id;

      const avaliacao = await AvaliacaoService.atualizarAvaliacao(id, tenant_id, req.body);

      if (!avaliacao) {
        return res.status(404).json({
          sucesso: false,
          erro: 'Avaliação não encontrada',
        });
      }

      return res.json({
        sucesso: true,
        mensagem: 'Avaliação atualizada com sucesso',
        dados: avaliacao,
      });
    } catch (err) {
      console.error('Erro ao atualizar avaliação:', err.message);

      if (err.message.includes('Nenhum campo')) {
        return res.status(400).json({
          sucesso: false,
          erro: err.message,
        });
      }

      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao atualizar avaliação',
      });
    }
  }

  /**
   * DELETE /avaliacoes/:id
   * Remove uma avaliação e suas vinculações de questões.
   */
  static async remover(req, res) {
    try {
      const { id } = req.params;
      const tenant_id = req.tenant_id;

      const avaliacao = await AvaliacaoService.removerAvaliacao(id, tenant_id);

      if (!avaliacao) {
        return res.status(404).json({
          sucesso: false,
          erro: 'Avaliação não encontrada',
        });
      }

      return res.json({
        sucesso: true,
        mensagem: 'Avaliação removida com sucesso',
        dados: avaliacao,
      });
    } catch (err) {
      console.error('Erro ao remover avaliação:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao remover avaliação',
      });
    }
  }

  /**
   * DELETE /avaliacoes/:id/despublicar
   * Despublica uma avaliação (torna invisível para alunos).
   */
  static async despublicar(req, res) {
    try {
      const { id } = req.params;
      const tenant_id = req.tenant_id;

      const avaliacao = await AvaliacaoService.despublicarAvaliacao(id, tenant_id);

      if (!avaliacao) {
        return res.status(404).json({
          sucesso: false,
          erro: 'Avaliação não encontrada',
        });
      }

      return res.json({
        sucesso: true,
        mensagem: 'Avaliação despublicada com sucesso',
        dados: avaliacao,
      });
    } catch (err) {
      console.error('Erro ao despublicar avaliação:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao despublicar avaliação',
      });
    }
  }

  /**
   * POST /avaliacoes/:id/publicar
   * Publica uma avaliação (torna visível para alunos).
   */
  static async publicar(req, res) {
    try {
      const { id } = req.params;
      const tenant_id = req.tenant_id;

      const avaliacao = await AvaliacaoService.publicarAvaliacao(id, tenant_id);

      if (!avaliacao) {
        return res.status(404).json({
          sucesso: false,
          erro: 'Avaliação não encontrada',
        });
      }

      return res.json({
        sucesso: true,
        mensagem: 'Avaliação publicada com sucesso',
        dados: avaliacao,
      });
    } catch (err) {
      console.error('Erro ao publicar avaliação:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao publicar avaliação',
      });
    }
  }
}

module.exports = AvaliacaoController;
