const DisciplinaService = require('../services/disciplinaService');

/**
 * Controller de Disciplinas — recebe requisições HTTP e delega ao DisciplinaService.
 * Isolamento: todas as operações usam o tenant_id do usuário autenticado.
 */
class DisciplinaController {
  /**
   * GET /disciplinas
   * Lista disciplinas do tenant do usuário logado.
   * Query params opcionais: ativa, busca
   */
  static async listar(req, res) {
    try {
      const tenant_id = req.tenant_id;
      const { ativa, busca } = req.query;

      const disciplinas = await DisciplinaService.listarDisciplinas(tenant_id, {
        ativa,
        busca,
      });

      return res.json({
        sucesso: true,
        dados: disciplinas,
        total: disciplinas.length,
        tenant_id,
      });
    } catch (err) {
      console.error('Erro ao listar disciplinas:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao listar disciplinas',
      });
    }
  }

  /**
   * GET /disciplinas/:id
   * Busca uma disciplina pelo ID dentro do tenant do usuário.
   */
  static async buscarPorId(req, res) {
    try {
      const { id } = req.params;
      const tenant_id = req.tenant_id;

      const disciplina = await DisciplinaService.buscarDisciplinaPorId(id, tenant_id);

      if (!disciplina) {
        return res.status(404).json({
          sucesso: false,
          erro: 'Disciplina não encontrada',
        });
      }

      return res.json({
        sucesso: true,
        dados: disciplina,
      });
    } catch (err) {
      console.error('Erro ao buscar disciplina:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao buscar disciplina',
      });
    }
  }

  /**
   * POST /disciplinas
   * Cria uma nova disciplina vinculada ao tenant do usuário.
   */
  static async criar(req, res) {
    try {
      const tenant_id = req.tenant_id;
      const { nome, codigo, carga_horaria } = req.body;

      if (!nome) {
        return res.status(400).json({
          sucesso: false,
          erro: 'Campo obrigatório: nome',
        });
      }

      const disciplina = await DisciplinaService.criarDisciplina(tenant_id, {
        nome,
        codigo,
        carga_horaria,
      });

      return res.status(201).json({
        sucesso: true,
        mensagem: 'Disciplina criada com sucesso',
        dados: disciplina,
      });
    } catch (err) {
      console.error('Erro ao criar disciplina:', err.message);

      if (err.message.includes('Já existe') || err.message.includes('obrigatório')) {
        return res.status(400).json({
          sucesso: false,
          erro: err.message,
        });
      }

      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao criar disciplina',
      });
    }
  }

  /**
   * PUT /disciplinas/:id
   * Atualiza uma disciplina existente dentro do tenant.
   */
  static async atualizar(req, res) {
    try {
      const { id } = req.params;
      const tenant_id = req.tenant_id;

      const disciplina = await DisciplinaService.atualizarDisciplina(id, tenant_id, req.body);

      if (!disciplina) {
        return res.status(404).json({
          sucesso: false,
          erro: 'Disciplina não encontrada',
        });
      }

      return res.json({
        sucesso: true,
        mensagem: 'Disciplina atualizada com sucesso',
        dados: disciplina,
      });
    } catch (err) {
      console.error('Erro ao atualizar disciplina:', err.message);

      if (err.message.includes('Nenhum campo')) {
        return res.status(400).json({
          sucesso: false,
          erro: err.message,
        });
      }

      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao atualizar disciplina',
      });
    }
  }

  /**
   * DELETE /disciplinas/:id
   * Desativa uma disciplina (soft delete) dentro do tenant.
   */
  static async desativar(req, res) {
    try {
      const { id } = req.params;
      const tenant_id = req.tenant_id;

      const disciplina = await DisciplinaService.desativarDisciplina(id, tenant_id);

      if (!disciplina) {
        return res.status(404).json({
          sucesso: false,
          erro: 'Disciplina não encontrada',
        });
      }

      return res.json({
        sucesso: true,
        mensagem: 'Disciplina desativada com sucesso',
        dados: disciplina,
      });
    } catch (err) {
      console.error('Erro ao desativar disciplina:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao desativar disciplina',
      });
    }
  }
}

module.exports = DisciplinaController;
