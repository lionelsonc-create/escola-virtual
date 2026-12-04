const AtividadeService = require('../services/atividadeService');

/**
 * Controller de Atividades / Tarefas — recebe requisições HTTP e delega ao serviço.
 * Isolamento: todas as operações usam o tenant_id do usuário autenticado.
 */
class AtividadeController {
  /**
   * GET /salas/:sala_id/atividades
   * Lista atividades de uma sala dentro do tenant do usuário.
   * Query params: tipo, publicado, busca
   */
  static async listar(req, res) {
    try {
      const { sala_id } = req.params;
      const tenant_id = req.tenant_id;
      const { tipo, publicado, busca } = req.query;

      const atividades = await AtividadeService.listarAtividades(sala_id, tenant_id, {
        tipo,
        publicado,
        busca,
      });

      // Adicionar contagem de entregas para cada atividade
      const atividadesComContagem = await Promise.all(
        atividades.map(async (atividade) => {
          const totalEntregas = await AtividadeService.contarEntregas(atividade.id, tenant_id);
          const entregasPorStatus = await AtividadeService.contarEntregasPorStatus(atividade.id, tenant_id);
          return { ...atividade, total_entregas: totalEntregas, entregas_por_status: entregasPorStatus };
        })
      );

      return res.json({
        sucesso: true,
        dados: atividadesComContagem,
        total: atividadesComContagem.length,
        sala_id,
        tenant_id,
      });
    } catch (err) {
      console.error('Erro ao listar atividades:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao listar atividades',
      });
    }
  }

  /**
   * GET /atividades/:id
   * Busca uma atividade pelo ID dentro do tenant do usuário.
   */
  static async buscarPorId(req, res) {
    try {
      const { id } = req.params;
      const tenant_id = req.tenant_id;

      const atividade = await AtividadeService.buscarAtividadePorId(id, tenant_id);

      if (!atividade) {
        return res.status(404).json({
          sucesso: false,
          erro: 'Atividade não encontrada',
        });
      }

      const totalEntregas = await AtividadeService.contarEntregas(id, tenant_id);
      const entregasPorStatus = await AtividadeService.contarEntregasPorStatus(id, tenant_id);

      return res.json({
        sucesso: true,
        dados: { ...atividade, total_entregas, entregas_por_status },
      });
    } catch (err) {
      console.error('Erro ao buscar atividade:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao buscar atividade',
      });
    }
  }

  /**
   * POST /salas/:sala_id/atividades
   * Cria uma nova atividade vinculada a uma sala.
   */
  static async criar(req, res) {
    try {
      const { sala_id } = req.params;
      const tenant_id = req.tenant_id;
      const { titulo, nome, descricao, tipo, instrucoes, prazo_entrega, pontuacao_maxima, permite_arquivo } = req.body;
      const tituloAtividade = titulo || nome;

      if (!tituloAtividade) {
        return res.status(400).json({
          sucesso: false,
          erro: 'Campo obrigatório: titulo',
        });
      }

      const atividade = await AtividadeService.criarAtividade(tenant_id, {
        sala_id,
        titulo: tituloAtividade,
        descricao,
        tipo,
        instrucoes,
        prazo_entrega,
        pontuacao_maxima,
        permite_arquivo,
      });

      return res.status(201).json({
        sucesso: true,
        mensagem: 'Atividade criada com sucesso',
        dados: atividade,
      });
    } catch (err) {
      console.error('Erro ao criar atividade:', err.message);

      if (err.message.includes('não encontrada') || err.message.includes('obrigatório')) {
        return res.status(400).json({
          sucesso: false,
          erro: err.message,
        });
      }

      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao criar atividade',
      });
    }
  }

  /**
   * PUT /atividades/:id
   * Atualiza uma atividade existente dentro do tenant.
   */
  static async atualizar(req, res) {
    try {
      const { id } = req.params;
      const tenant_id = req.tenant_id;

      const dados = { ...req.body };
      if (dados.titulo === undefined && dados.nome !== undefined) {
        dados.titulo = dados.nome;
      }
      delete dados.nome;

      const atividade = await AtividadeService.atualizarAtividade(id, tenant_id, dados);

      if (!atividade) {
        return res.status(404).json({
          sucesso: false,
          erro: 'Atividade não encontrada',
        });
      }

      return res.json({
        sucesso: true,
        mensagem: 'Atividade atualizada com sucesso',
        dados: atividade,
      });
    } catch (err) {
      console.error('Erro ao atualizar atividade:', err.message);

      if (err.message.includes('Nenhum campo')) {
        return res.status(400).json({
          sucesso: false,
          erro: err.message,
        });
      }

      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao atualizar atividade',
      });
    }
  }

  /**
   * DELETE /atividades/:id
   * Despublica uma atividade (soft delete de visibilidade) dentro do tenant.
   */
  static async desativar(req, res) {
    try {
      const { id } = req.params;
      const tenant_id = req.tenant_id;

      const atividade = await AtividadeService.despublicarAtividade(id, tenant_id);

      if (!atividade) {
        return res.status(404).json({
          sucesso: false,
          erro: 'Atividade não encontrada',
        });
      }

      return res.json({
        sucesso: true,
        mensagem: 'Atividade despublicada com sucesso',
        dados: atividade,
      });
    } catch (err) {
      console.error('Erro ao despublicar atividade:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao despublicar atividade',
      });
    }
  }

  /**
   * POST /atividades/:id/publicar
   * Publica uma atividade (torna visível para alunos).
   */
  static async publicar(req, res) {
    try {
      const { id } = req.params;
      const tenant_id = req.tenant_id;

      const atividade = await AtividadeService.publicarAtividade(id, tenant_id);

      if (!atividade) {
        return res.status(404).json({
          sucesso: false,
          erro: 'Atividade não encontrada',
        });
      }

      return res.json({
        sucesso: true,
        mensagem: 'Atividade publicada com sucesso',
        dados: atividade,
      });
    } catch (err) {
      console.error('Erro ao publicar atividade:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao publicar atividade',
      });
    }
  }
}

module.exports = AtividadeController;
