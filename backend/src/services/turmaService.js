const { query, getClient } = require('../db/connection');

/**
 * Serviço de Turmas — regras de negócio para gerenciar turmas dentro de uma escola (tenant).
 * Isolamento multi-tenant: toda operação filtra por tenant_id.
 */
class TurmaService {
  /**
   * Lista turmas de um tenant específico.
   */
  static async listarTurmas(tenant_id, { ano_letivo, ativa, busca }) {
    let sql = `
      SELECT id, nome, ano_letivo, turno, capacidade, sala_fisica, ativa, criado_em
      FROM turmas
      WHERE tenant_id = $1
    `;
    const valores = [tenant_id];
    let idx = 2;

    if (ano_letivo) {
      sql += ` AND ano_letivo = $${idx}`;
      valores.push(ano_letivo);
      idx++;
    }

    if (ativa !== undefined) {
      sql += ` AND ativa = $${idx}`;
      valores.push(ativa === 'true');
      idx++;
    }

    if (busca) {
      sql += ` AND nome ILIKE $${idx}`;
      valores.push(`%${busca}%`);
      idx++;
    }

    sql += ` ORDER BY nome`;

    const res = await query(sql, valores);
    return res.rows;
  }

  /**
   * Busca uma turma pelo ID dentro de um tenant.
   */
  static async buscarTurmaPorId(id, tenant_id) {
    const res = await query(
      `SELECT id, nome, ano_letivo, turno, capacidade, sala_fisica, ativa, criado_em
       FROM turmas
       WHERE id = $1 AND tenant_id = $2`,
      [id, tenant_id]
    );
    return res.rows[0] || null;
  }

  /**
   * Cria uma nova turma vinculada ao tenant.
   */
  static async criarTurma(tenant_id, { nome, ano_letivo, turno, capacidade, sala_fisica }) {
    const client = await getClient();
    try {
      await client.query('BEGIN');

      // Verificar se já existe turma com mesmo nome neste tenant e ano
      const existente = await client.query(
        `SELECT id FROM turmas
         WHERE tenant_id = $1 AND nome = $2 AND ano_letivo = $3`,
        [tenant_id, nome, ano_letivo]
      );
      if (existente.rows.length > 0) {
        throw new Error('Já existe uma turma com este nome neste ano letivo');
      }

      const res = await client.query(
        `INSERT INTO turmas (tenant_id, nome, ano_letivo, turno, capacidade, sala_fisica, ativa)
         VALUES ($1, $2, $3, $4, $5, $6, true)
         RETURNING id, nome, ano_letivo, turno, capacidade, sala_fisica, ativa, criado_em`,
        [
          tenant_id, nome, ano_letivo,
          turno || 'manha', capacidade || 40, sala_fisica || null,
        ]
      );

      await client.query('COMMIT');
      return res.rows[0];
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  /**
   * Atualiza uma turma existente (apenas dentro do mesmo tenant).
   */
  static async atualizarTurma(id, tenant_id, dados) {
    const camposPermitidos = ['nome', 'ano_letivo', 'turno', 'capacidade', 'sala_fisica', 'ativa'];

    const campos = [];
    const valores = [];
    let idx = 1;

    for (const campo of camposPermitidos) {
      if (dados[campo] !== undefined) {
        campos.push(`${campo} = $${idx}`);
        valores.push(dados[campo]);
        idx++;
      }
    }

    if (campos.length === 0) {
      throw new Error('Nenhum campo para atualizar');
    }

    valores.push(id, tenant_id);
    const sql = `
      UPDATE turmas
      SET ${campos.join(', ')}
      WHERE id = $${idx} AND tenant_id = $${idx + 1}
      RETURNING id, nome, ano_letivo, turno, capacidade, sala_fisica, ativa
    `;

    const res = await query(sql, valores);
    return res.rows[0] || null;
  }

  /**
   * Desativa uma turma (soft delete) dentro do tenant.
   */
  static async desativarTurma(id, tenant_id) {
    const res = await query(
      `UPDATE turmas SET ativa = false
       WHERE id = $1 AND tenant_id = $2
       RETURNING id, nome, ativa`,
      [id, tenant_id]
    );
    return res.rows[0] || null;
  }

  /**
   * Conta quantos alunos estão matriculados em uma turma.
   */
  static async contarMatriculados(turma_id, tenant_id) {
    const res = await query(
      `SELECT COUNT(*) AS total FROM matriculas
       WHERE turma_id = $1 AND tenant_id = $2 AND status = 'ativa'`,
      [turma_id, tenant_id]
    );
    return parseInt(res.rows[0].total, 10);
  }
}

module.exports = TurmaService;
