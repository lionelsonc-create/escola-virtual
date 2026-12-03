const DashboardService = require('../services/dashboardService');

/**
 * Controller de Dashboard — métricas para professores e gestores.
 */
class DashboardController {
  /**
   * GET /dashboard/metricas-escola
   * Métricas gerais da escola (gestor/admin).
   */
  static async metricasEscola(req, res) {
    try {
      const tenant_id = req.tenant_id;
      const metricas = await DashboardService.metricasEscola(tenant_id);

      return res.json({
        sucesso: true,
        dados: metricas,
      });
    } catch (err) {
      console.error('Erro ao obter métricas da escola:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao obter métricas',
      });
    }
  }

  /**
   * GET /dashboard/desempenho-turma
   * Desempenho por turma.
   * Query: ?turma_id=...&periodo=...&ano_letivo=...
   */
  static async desempenhoPorTurma(req, res) {
    try {
      const tenant_id = req.tenant_id;
      const { turma_id, periodo, ano_letivo } = req.query;

      const desempenho = await DashboardService.desempenhoPorTurma(tenant_id, {
        turma_id,
        periodo,
        ano_letivo,
      });

      return res.json({
        sucesso: true,
        dados: desempenho,
        total: desempenho.length,
      });
    } catch (err) {
      console.error('Erro ao obter desempenho por turma:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao obter desempenho',
      });
    }
  }

  /**
   * GET /dashboard/desempenho-disciplina
   * Desempenho por disciplina.
   * Query: ?disciplina_id=...&periodo=...&ano_letivo=...
   */
  static async desempenhoPorDisciplina(req, res) {
    try {
      const tenant_id = req.tenant_id;
      const { disciplina_id, periodo, ano_letivo } = req.query;

      const desempenho = await DashboardService.desempenhoPorDisciplina(tenant_id, {
        disciplina_id,
        periodo,
        ano_letivo,
      });

      return res.json({
        sucesso: true,
        dados: desempenho,
        total: desempenho.length,
      });
    } catch (err) {
      console.error('Erro ao obter desempenho por disciplina:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao obter desempenho por disciplina',
      });
    }
  }

  /**
   * GET /dashboard/frequencia-turma
   * Frequência por turma.
   * Query: ?turma_id=...
   */
  static async frequenciaPorTurma(req, res) {
    try {
      const tenant_id = req.tenant_id;
      const { turma_id } = req.query;

      const frequencia = await DashboardService.frequenciaPorTurma(tenant_id, {
        turma_id,
      });

      return res.json({
        sucesso: true,
        dados: frequencia,
        total: frequencia.length,
      });
    } catch (err) {
      console.error('Erro ao obter frequência por turma:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao obter frequência',
      });
    }
  }

  /**
   * GET /dashboard/alunos-desempenho-baixo
   * Alunos com desempenho abaixo de um limite (para intervenção).
   * Query: ?limiteMedia=...&periodo=...&ano_letivo=...
   */
  static async alunosDesempenhoBaixo(req, res) {
    try {
      const tenant_id = req.tenant_id;
      const { limiteMedia, periodo, ano_letivo } = req.query;

      const alunos = await DashboardService.alunosDesempenhoBaixo(tenant_id, {
        limiteMedia: limiteMedia ? parseFloat(limiteMedia) : 6,
        periodo,
        ano_letivo,
      });

      return res.json({
        sucesso: true,
        dados: alunos,
        total: alunos.length,
      });
    } catch (err) {
      console.error('Erro ao obter alunos com desempenho baixo:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao obter alunos',
      });
    }
  }

  /**
   * GET /dashboard/evolucao-notas
   * Evolução de notas ao longo do tempo (para gráficos).
   * Query: ?aluno_id=...&disciplina_id=...
   */
  static async evolucaoNotas(req, res) {
    try {
      const tenant_id = req.tenant_id;
      const { aluno_id, disciplina_id } = req.query;

      const evolucao = await DashboardService.evolucaoNotas(tenant_id, {
        aluno_id,
        disciplina_id,
      });

      return res.json({
        sucesso: true,
        dados: evolucao,
        total: evolucao.length,
      });
    } catch (err) {
      console.error('Erro ao obter evolução de notas:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao obter evolução',
      });
    }
  }

  /**
   * GET /dashboard/professor
   * Dashboard do professor — salas que ele leciona.
   */
  static async dashboardProfessor(req, res) {
    try {
      const tenant_id = req.tenant_id;
      const professor_id = req.usuario.id;

      const dashboard = await DashboardService.dashboardProfessor(tenant_id, professor_id);

      return res.json({
        sucesso: true,
        dados: dashboard,
      });
    } catch (err) {
      console.error('Erro ao obter dashboard do professor:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao obter dashboard',
      });
    }
  }

  /**
   * GET /dashboard/desempenho-questao
   * Desempenho por questao (acertos/erros) - para relatorios de gabarito.
   * Query: ?questao_id=...
   */
  static async desempenhoPorQuestao(req, res) {
    try {
      const tenant_id = req.tenant_id;
      const { questao_id } = req.query;

      const desempenho = await DashboardService.desempenhoPorQuestao(tenant_id, {
        questao_id,
      });

      return res.json({
        sucesso: true,
        dados: desempenho,
        total: desempenho.length,
      });
    } catch (err) {
      console.error('Erro ao obter desempenho por questao:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao obter desempenho por questao',
      });
    }
  }
}

module.exports = DashboardController;
