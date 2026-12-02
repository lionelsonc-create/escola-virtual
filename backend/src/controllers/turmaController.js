const TurmaService = require('../services/turmaService');

/**
 * Controller de Turmas — recebe requisições HTTP e delega ao TurmaService.
 * Isolamento: todas as operações usam o tenant_id do usuário autenticado.
 */
class TurmaController {
  /**
   * GET /turmas
   * Lista turmas do tenant do usuário logado.
   * Query params opcionais: ano_letivo, ativa, busca
   */
  static async listar(req, res) {
    try {
      const tenant_id = req.tenant_id;
      const { ano_letivo, ativa, busca } = req.query;

      const turmas = await TurmaService.listarTurmas(tenant_id, {
        ano_letivo,
        ativa,
        busca,
      });

      return res.json({
        sucesso: true,
        dados: turmas,
        total: turmas.length,
        tenant_id,
      });
    } catch (err) {
      console.error('Erro ao listar turmas:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao listar turmas',
      });
    }
  }

  /**
   * GET /turmas/:id
   * Busca uma turma pelo ID dentro do tenant do usuário.
   */
  static async buscarPorId(req, res) {
    try {
      const { id } = req.params;
      const tenant_id = req.tenant_id;

      const turma = await TurmaService.buscarTurmaPorId(id, tenant_id);

      if (!turma) {
        return res.status(404).json({
          sucesso: false,
          erro: 'Turma não encontrada',
        });
      }

      // Contar matriculados
      const totalAlunos = await TurmaService.contarMatriculados(id, tenant_id);

      return res.json({
        sucesso: true,
        dados: { ...turma, total_alunos: totalAlunos },
      });
    } catch (err) {
      console.error('Erro ao buscar turma:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao buscar turma',
      });
    }
  }

  /**
   * POST /turmas
   * Cria uma nova turma vinculada ao tenant do usuário.
   */
  static async criar(req, res) {
    try {
      const tenant_id = req.tenant_id;
      const { nome, ano_letivo, turno, capacidade, sala_fisica } = req.body;

      if (!nome || !ano_letivo) {
        return res.status(400).json({
          sucesso: false,
          erro: 'Campos obrigatórios: nome, ano_letivo',
        });
      }

      const turma = await TurmaService.criarTurma(tenant_id, {
        nome,
        ano_letivo,
        turno,
        capacidade,
        sala_fisica,
      });

      return res.status(201).json({
        sucesso: true,
        mensagem: 'Turma criada com sucesso',
        dados: turma,
      });
    } catch (err) {
      console.error('Erro ao criar turma:', err.message);

      if (
        err.message.includes('Já existe') ||
        err.message.includes('obrigatório')
      ) {
        return res.status(400).json({
          sucesso: false,
          erro: err.message,
        });
      }

      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao criar turma',
      });
    }
  }

  /**
   * PUT /turmas/:id
   * Atualiza uma turma existente dentro do tenant.
   */
  static async atualizar(req, res) {
    try {
      const { id } = req.params;
      const tenant_id = req.tenant_id;

      const turma = await TurmaService.atualizarTurma(id, tenant_id, req.body);

      if (!turma) {
        return res.status(404).json({
          sucesso: false,
          erro: 'Turma não encontrada',
        });
      }

      return res.json({
        sucesso: true,
        mensagem: 'Turma atualizada com sucesso',
        dados: turma,
      });
    } catch (err) {
      console.error('Erro ao atualizar turma:', err.message);

      if (err.message.includes('Nenhum campo')) {
        return res.status(400).json({
          sucesso: false,
          erro: err.message,
        });
      }

      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao atualizar turma',
      });
    }
  }

  /**
   * DELETE /turmas/:id
   * Desativa uma turma (soft delete) dentro do tenant.
   */
  static async desativar(req, res) {
    try {
      const { id } = req.params;
      const tenant_id = req.tenant_id;

      const turma = await TurmaService.desativarTurma(id, tenant_id);

      if (!turma) {
        return res.status(404).json({
          sucesso: false,
          erro: 'Turma não encontrada',
        });
      }

      return res.json({
        sucesso: true,
        mensagem: 'Turma desativada com sucesso',
        dados: turma,
      });
    } catch (err) {
      console.error('Erro ao desativar turma:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao desativar turma',
      });
    }
  }
}

module.exports = TurmaController;
