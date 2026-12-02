const ModuloService = require('../services/moduloService');

/**
 * Controller de Módulos — recebe requisições HTTP e delega ao ModuloService.
 * Isolamento: todas as operações usam o tenant_id do usuário autenticado.
 */
class ModuloController {
  /**
   * GET /salas/:sala_id/modulos
   * Lista módulos de uma sala dentro do tenant do usuário.
   */
  static async listar(req, res) {
    try {
      const { sala_id } = req.params;
      const tenant_id = req.tenant_id;
      const { ativo, busca } = req.query;

      const modulos = await ModuloService.listarModulos(sala_id, tenant_id, {
        ativo,
        busca,
      });

      // Adicionar contagem de aulas para cada módulo
      const modulosComContagem = await Promise.all(
        modulos.map(async (modulo) => {
          const totalAulas = await ModuloService.contarAulas(modulo.id, tenant_id);
          return { ...modulo, total_aulas: totalAulas };
        })
      );

      return res.json({
        sucesso: true,
        dados: modulosComContagem,
        total: modulosComContagem.length,
        sala_id,
        tenant_id,
      });
    } catch (err) {
      console.error('Erro ao listar módulos:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao listar módulos',
      });
    }
  }

  /**
   * GET /modulos/:id
   * Busca um módulo pelo ID dentro do tenant do usuário.
   */
  static async buscarPorId(req, res) {
    try {
      const { id } = req.params;
      const tenant_id = req.tenant_id;

      const modulo = await ModuloService.buscarModuloPorId(id, tenant_id);

      if (!modulo) {
        return res.status(404).json({
          sucesso: false,
          erro: 'Módulo não encontrado',
        });
      }

      const totalAulas = await ModuloService.contarAulas(id, tenant_id);

      return res.json({
        sucesso: true,
        dados: { ...modulo, total_aulas: totalAulas },
      });
    } catch (err) {
      console.error('Erro ao buscar módulo:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao buscar módulo',
      });
    }
  }

  /**
   * POST /salas/:sala_id/modulos
   * Cria um novo módulo vinculado a uma sala.
   */
  static async criar(req, res) {
    try {
      const { sala_id } = req.params;
      const tenant_id = req.tenant_id;
      const { nome, descricao, ordem } = req.body;

      if (!nome) {
        return res.status(400).json({
          sucesso: false,
          erro: 'Campo obrigatório: nome',
        });
      }

      const modulo = await ModuloService.criarModulo(tenant_id, {
        sala_id,
        nome,
        descricao,
        ordem,
      });

      return res.status(201).json({
        sucesso: true,
        mensagem: 'Módulo criado com sucesso',
        dados: modulo,
      });
    } catch (err) {
      console.error('Erro ao criar módulo:', err.message);

      if (err.message.includes('não encontrada') || err.message.includes('obrigatório')) {
        return res.status(400).json({
          sucesso: false,
          erro: err.message,
        });
      }

      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao criar módulo',
      });
    }
  }

  /**
   * PUT /modulos/:id
   * Atualiza um módulo existente dentro do tenant.
   */
  static async atualizar(req, res) {
    try {
      const { id } = req.params;
      const tenant_id = req.tenant_id;

      const modulo = await ModuloService.atualizarModulo(id, tenant_id, req.body);

      if (!modulo) {
        return res.status(404).json({
          sucesso: false,
          erro: 'Módulo não encontrado',
        });
      }

      return res.json({
        sucesso: true,
        mensagem: 'Módulo atualizado com sucesso',
        dados: modulo,
      });
    } catch (err) {
      console.error('Erro ao atualizar módulo:', err.message);

      if (err.message.includes('Nenhum campo')) {
        return res.status(400).json({
          sucesso: false,
          erro: err.message,
        });
      }

      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao atualizar módulo',
      });
    }
  }

  /**
   * DELETE /modulos/:id
   * Desativa um módulo (soft delete) dentro do tenant.
   */
  static async desativar(req, res) {
    try {
      const { id } = req.params;
      const tenant_id = req.tenant_id;

      const modulo = await ModuloService.desativarModulo(id, tenant_id);

      if (!modulo) {
        return res.status(404).json({
          sucesso: false,
          erro: 'Módulo não encontrado',
        });
      }

      return res.json({
        sucesso: true,
        mensagem: 'Módulo desativado com sucesso',
        dados: modulo,
      });
    } catch (err) {
      console.error('Erro ao desativar módulo:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao desativar módulo',
      });
    }
  }
}

module.exports = ModuloController;
