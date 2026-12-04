const AlunoService = require('../services/alunoService');

/**
 * Controller de Alunos — listagem para gestão (admin/coordenador/secretaria).
 */
class AlunoController {
  /**
   * GET /alunos
   * Lista os alunos do tenant com turmas/matrículas e um resumo.
   */
  static async listar(req, res) {
    try {
      const tenant_id = req.tenant_id;

      const [alunos, resumo] = await Promise.all([
        AlunoService.listarAlunos(tenant_id),
        AlunoService.resumo(tenant_id),
      ]);

      return res.json({
        sucesso: true,
        dados: alunos,
        resumo,
        total: alunos.length,
      });
    } catch (err) {
      console.error('Erro ao listar alunos:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao listar alunos',
      });
    }
  }
}

module.exports = AlunoController;
