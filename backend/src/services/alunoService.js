const { query } = require('../db/connection');

/**
 * Serviço de Alunos — listagem de alunos do tenant com suas turmas/matrículas.
 * Isolamento multi-tenant: toda operação filtra por tenant_id.
 */
class AlunoService {
  /**
   * Lista os alunos (usuários com perfil 'aluno') do tenant,
   * incluindo as turmas em que estão matriculados.
   */
  static async listarAlunos(tenant_id) {
    const res = await query(
      `SELECT
         u.id,
         u.nome,
         u.email,
         u.ativo,
         u.criado_em,
         COALESCE(
           json_agg(
             DISTINCT jsonb_build_object(
               'id', t.id,
               'nome', t.nome,
               'ano_letivo', t.ano_letivo,
               'turno', t.turno,
               'status', m.status
             )
           ) FILTER (WHERE t.id IS NOT NULL),
           '[]'
         ) AS turmas,
         MAX(m.data_matricula) AS ultima_matricula
       FROM usuarios u
       JOIN usuario_perfis up ON up.usuario_id = u.id AND up.ativo = true
       JOIN perfis p ON p.id = up.perfil_id AND p.nome = 'aluno'
       LEFT JOIN matriculas m ON m.aluno_id = u.id AND m.tenant_id = u.tenant_id
       LEFT JOIN turmas t ON t.id = m.turma_id AND t.tenant_id = m.tenant_id
       WHERE u.tenant_id = $1
       GROUP BY u.id
       ORDER BY u.criado_em DESC`,
      [tenant_id]
    );

    return res.rows;
  }

  /**
   * Resumo quantitativo de alunos do tenant.
   */
  static async resumo(tenant_id) {
    const res = await query(
      `SELECT
         COUNT(DISTINCT u.id) FILTER (WHERE u.ativo = true) AS total_alunos,
         COUNT(DISTINCT m.aluno_id) FILTER (WHERE m.status = 'ativa') AS alunos_matriculados
       FROM usuarios u
       JOIN usuario_perfis up ON up.usuario_id = u.id AND up.ativo = true
       JOIN perfis p ON p.id = up.perfil_id AND p.nome = 'aluno'
       LEFT JOIN matriculas m ON m.aluno_id = u.id AND m.tenant_id = u.tenant_id
       WHERE u.tenant_id = $1`,
      [tenant_id]
    );

    const row = res.rows[0] || {};
    return {
      total_alunos: parseInt(row.total_alunos || 0, 10),
      alunos_matriculados: parseInt(row.alunos_matriculados || 0, 10),
    };
  }
}

module.exports = AlunoService;
