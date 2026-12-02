const ExercicioInterativoService = require('../services/exercicioInterativoService');

/**
 * Controller de Exercícios Interativos — recebe requisições HTTP e delega ao serviço.
 * Isolamento: todas as operações usam o tenant_id do usuário autenticado.
 */
class ExercicioInterativoController {
  /**
   * GET /aulas/:aula_id/exercicios
   * Lista exercícios de uma aula dentro do tenant do usuário.
   */
  static async listar(req, res) {
    try {
      const { aula_id } = req.params;
      const tenant_id = req.tenant_id;

      const exercicios = await ExercicioInterativoService.listarExercicios(aula_id, tenant_id);

      return res.json({
        sucesso: true,
        dados: exercicios,
        total: exercicios.length,
        aula_id,
        tenant_id,
      });
    } catch (err) {
      console.error('Erro ao listar exercícios:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao listar exercícios',
      });
    }
  }

  /**
   * GET /exercicios/:id
   * Busca um exercício pelo ID dentro do tenant do usuário.
   */
  static async buscarPorId(req, res) {
    try {
      const { id } = req.params;
      const tenant_id = req.tenant_id;

      const exercicio = await ExercicioInterativoService.buscarExercicioPorId(id, tenant_id);

      if (!exercicio) {
        return res.status(404).json({
          sucesso: false,
          erro: 'Exercício não encontrado',
        });
      }

      return res.json({
        sucesso: true,
        dados: exercicio,
      });
    } catch (err) {
      console.error('Erro ao buscar exercício:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao buscar exercício',
      });
    }
  }

  /**
   * POST /aulas/:aula_id/exercicios
   * Cria um novo exercício vinculado a uma aula.
   */
  static async criar(req, res) {
    try {
      const { aula_id } = req.params;
      const tenant_id = req.tenant_id;
      const { enunciado, tipo, alternativas, resposta_correta, pontuacao } = req.body;

      if (!enunciado) {
        return res.status(400).json({
          sucesso: false,
          erro: 'Campo obrigatório: enunciado',
        });
      }

      const exercicio = await ExercicioInterativoService.criarExercicio(tenant_id, {
        aula_id,
        enunciado,
        tipo,
        alternativas,
        resposta_correta,
        pontuacao,
      });

      return res.status(201).json({
        sucesso: true,
        mensagem: 'Exercício criado com sucesso',
        dados: exercicio,
      });
    } catch (err) {
      console.error('Erro ao criar exercício:', err.message);

      if (err.message.includes('não encontrada') || err.message.includes('obrigatório')) {
        return res.status(400).json({
          sucesso: false,
          erro: err.message,
        });
      }

      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao criar exercício',
      });
    }
  }

  /**
   * PUT /exercicios/:id
   * Atualiza um exercício existente dentro do tenant.
   */
  static async atualizar(req, res) {
    try {
      const { id } = req.params;
      const tenant_id = req.tenant_id;

      const exercicio = await ExercicioInterativoService.atualizarExercicio(id, tenant_id, req.body);

      if (!exercicio) {
        return res.status(404).json({
          sucesso: false,
          erro: 'Exercício não encontrado',
        });
      }

      return res.json({
        sucesso: true,
        mensagem: 'Exercício atualizado com sucesso',
        dados: exercicio,
      });
    } catch (err) {
      console.error('Erro ao atualizar exercício:', err.message);

      if (err.message.includes('Nenhum campo')) {
        return res.status(400).json({
          sucesso: false,
          erro: err.message,
        });
      }

      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao atualizar exercício',
      });
    }
  }

  /**
   * DELETE /exercicios/:id
   * Remove um exercício dentro do tenant.
   */
  static async desativar(req, res) {
    try {
      const { id } = req.params;
      const tenant_id = req.tenant_id;

      const exercicio = await ExercicioInterativoService.desativarExercicio(id, tenant_id);

      if (!exercicio) {
        return res.status(404).json({
          sucesso: false,
          erro: 'Exercício não encontrado',
        });
      }

      return res.json({
        sucesso: true,
        mensagem: 'Exercício removido com sucesso',
        dados: exercicio,
      });
    } catch (err) {
      console.error('Erro ao remover exercício:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao remover exercício',
      });
    }
  }
}

module.exports = ExercicioInterativoController;
