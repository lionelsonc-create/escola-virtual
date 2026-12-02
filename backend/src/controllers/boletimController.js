const BoletimService = require('../services/boletimService');

/**
 * Controller de Boletim Escolar — notas, médias e frequência.
 */
class BoletimController {
  /**
   * POST /boletim/gerar
   * Gera boletim de um aluno para um período.
   */
  static async gerar(req, res) {
    try {
      const tenant_id = req.tenant_id;
      const { aluno_id, periodo, ano_letivo, turma_id, gerado_por } = req.body;

      if (!aluno_id || !periodo || !ano_letivo) {
        return res.status(400).json({
          sucesso: false,
          erro: 'Campos obrigatórios: aluno_id, periodo, ano_letivo',
        });
      }

      const resultado = await BoletimService.gerarBoletim(tenant_id, {
        aluno_id,
        periodo,
        ano_letivo,
        turma_id,
        gerado_por: gerado_por || req.usuario.id,
      });

      return res.status(201).json({
        sucesso: true,
        mensagem: 'Boletim gerado com sucesso',
        dados: resultado,
      });
    } catch (err) {
      console.error('Erro ao gerar boletim:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao gerar boletim',
      });
    }
  }

  /**
   * GET /boletim/turma
   * Lista boletins de uma turma.
   * Query: ?turma_id=...&periodo=...&ano_letivo=...
   */
  static async listarTurma(req, res) {
    try {
      const tenant_id = req.tenant_id;
      const { turma_id, periodo, ano_letivo } = req.query;

      const boletins = await BoletimService.listarBoletinsTurma(tenant_id, {
        turma_id,
        periodo,
        ano_letivo,
      });

      return res.json({
        sucesso: true,
        dados: boletins,
        total: boletins.length,
      });
    } catch (err) {
      console.error('Erro ao listar boletins da turma:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao listar boletins',
      });
    }
  }

  /**
   * GET /boletim/aluno/:aluno_id
   * Busca boletim de um aluno específico.
   * Query: ?periodo=...&ano_letivo=...
   */
  static async buscarAluno(req, res) {
    try {
      const { aluno_id } = req.params;
      const tenant_id = req.tenant_id;
      const { periodo, ano_letivo } = req.query;

      if (!periodo || !ano_letivo) {
        return res.status(400).json({
          sucesso: false,
          erro: 'Query params obrigatórios: periodo, ano_letivo',
        });
      }

      const boletim = await BoletimService.buscarBoletimAluno(tenant_id, {
        aluno_id,
        periodo,
        ano_letivo,
      });

      if (!boletim) {
        return res.status(404).json({
          sucesso: false,
          erro: 'Boletim não encontrado',
        });
      }

      return res.json({
        sucesso: true,
        dados: boletim,
      });
    } catch (err) {
      console.error('Erro ao buscar boletim do aluno:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao buscar boletim',
      });
    }
  }

  /**
   * GET /boletim/aluno/:aluno_id/historico
   * Lista histórico de boletins de um aluno.
   */
  static async historicoAluno(req, res) {
    try {
      const { aluno_id } = req.params;
      const tenant_id = req.tenant_id;

      const historico = await BoletimService.listarBoletinsAluno(tenant_id, aluno_id);

      return res.json({
        sucesso: true,
        dados: historico,
        total: historico.length,
      });
    } catch (err) {
      console.error('Erro ao listar histórico de boletins:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao listar histórico',
      });
    }
  }

  /**
   * GET /boletim/relatorio/turma
   * Relatório consolidado de boletins por turma (para gestores).
   * Query: ?turma_id=...&periodo=...&ano_letivo=...
   */
  static async relatorioTurma(req, res) {
    try {
      const tenant_id = req.tenant_id;
      const { turma_id, periodo, ano_letivo } = req.query;

      const relatorio = await BoletimService.relatorioBoletinsTurma(tenant_id, {
        turma_id,
        periodo,
        ano_letivo,
      });

      return res.json({
        sucesso: true,
        dados: relatorio,
      });
    } catch (err) {
      console.error('Erro ao gerar relatório de boletins:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao gerar relatório',
      });
    }
  }
}

module.exports = BoletimController;
