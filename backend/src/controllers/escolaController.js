const EscolaService = require('../services/escolaService');

/**
 * Controller de Escolas (Tenants) — recebe requisições HTTP e delega ao EscolaService.
 */
class EscolaController {
  /**
   * GET /escolas
   * Lista todas as escolas (super admin / admin master).
   */
  static async listar(req, res) {
    try {
      const escolas = await EscolaService.listarEscolas();
      return res.json({
        sucesso: true,
        dados: escolas,
        total: escolas.length,
      });
    } catch (err) {
      console.error('Erro ao listar escolas:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao listar escolas',
      });
    }
  }

  /**
   * GET /escolas/:id
   * Busca uma escola pelo ID.
   */
  static async buscarPorId(req, res) {
    try {
      const { id } = req.params;
      const escola = await EscolaService.buscarEscolaPorId(id);

      if (!escola) {
        return res.status(404).json({
          sucesso: false,
          erro: 'Escola não encontrada',
        });
      }

      return res.json({
        sucesso: true,
        dados: escola,
      });
    } catch (err) {
      console.error('Erro ao buscar escola:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao buscar escola',
      });
    }
  }

  /**
   * POST /escolas
   * Cria uma nova escola.
   */
  static async criar(req, res) {
    try {
      const {
        nome, nome_fantasia, cnpj, email, telefone,
        endereco, cidade, uf, cep, plano,
      } = req.body;

      if (!nome || !email) {
        return res.status(400).json({
          sucesso: false,
          erro: 'Campos obrigatórios: nome, email',
        });
      }

      const escola = await EscolaService.criarEscola({
        nome, nome_fantasia, cnpj, email, telefone,
        endereco, cidade, uf, cep, plano,
      });

      return res.status(201).json({
        sucesso: true,
        mensagem: 'Escola criada com sucesso',
        dados: escola,
      });
    } catch (err) {
      console.error('Erro ao criar escola:', err.message);

      if (
        err.message.includes('já cadastrado') ||
        err.message.includes('obrigatório')
      ) {
        return res.status(400).json({
          sucesso: false,
          erro: err.message,
        });
      }

      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao criar escola',
      });
    }
  }

  /**
   * PUT /escolas/:id
   * Atualiza uma escola existente.
   */
  static async atualizar(req, res) {
    try {
      const { id } = req.params;
      const escola = await EscolaService.atualizarEscola(id, req.body);

      if (!escola) {
        return res.status(404).json({
          sucesso: false,
          erro: 'Escola não encontrada',
        });
      }

      return res.json({
        sucesso: true,
        mensagem: 'Escola atualizada com sucesso',
        dados: escola,
      });
    } catch (err) {
      console.error('Erro ao atualizar escola:', err.message);

      if (err.message.includes('Nenhum campo')) {
        return res.status(400).json({
          sucesso: false,
          erro: err.message,
        });
      }

      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao atualizar escola',
      });
    }
  }

  /**
   * DELETE /escolas/:id
   * Desativa uma escola (soft delete).
   */
  static async desativar(req, res) {
    try {
      const { id } = req.params;
      const escola = await EscolaService.desativarEscola(id);

      if (!escola) {
        return res.status(404).json({
          sucesso: false,
          erro: 'Escola não encontrada',
        });
      }

      return res.json({
        sucesso: true,
        mensagem: 'Escola desativada com sucesso',
        dados: escola,
      });
    } catch (err) {
      console.error('Erro ao desativar escola:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao desativar escola',
      });
    }
  }
}

module.exports = EscolaController;
