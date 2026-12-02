const { query, getClient } = require('../db/connection');

/**
 * Serviço de Disciplinas — regras de negócio para gerenciar disciplinas dentro de uma escola (tenant).
 * Isolamento multi-tenant: toda operação filtra por tenant_id.
 */
class DisciplinaService {
  /**
   * Lista disciplinas de um tenant específico.
   */
  static async listarDisciplinas(tenant_id, { ativa, busca }) {
    let sql = `
      SELECT id, nome, codigo, carga_horaria, ativa, criado_em
      FROM disciplinas
      WHERE tenant_id = $1
    `;
    const valores = [tenant_id];
    let idx = 2;

    if (ativa !== undefined) {
      sql += ` AND ativa = $${idx}`;
      valores.push(ativa === 'true');
      idx++;
    }

    if (busca) {
      sql += ` AND (nome ILIKE $${idx} OR codigo ILIKE $${idx})`;
      valores.push(`%${busca}%`);
      idx++;
    }

    sql += ` ORDER BY nome`;

    const res = await query(sql, valores);
    return res.rows;
  }

  /**
   * Busca uma disciplina pelo ID dentro de um tenant.
   */
  static async buscarDisciplinaPorId(id, tenant_id) {
    const res = await query(
      `SELECT id, nome, codigo, carga_horaria, ativa, criado_em
       FROM disciplinas
       WHERE id = $1 AND tenant_id = $2`,
      [id, tenant_id]
    );
    return res.rows[0] || null;
  }

  /**
   * Cria uma nova disciplina vinculada ao tenant.
   */
  static async criarDisciplina(tenant_id, { nome, codigo, carga_horaria }) {
    const client = await getClient();
    try {
      await client.query('BEGIN');

      // Verificar se já existe disciplina com mesmo código neste tenant
      if (codigo) {
        const existente = await client.query(
          `SELECT id FROM disciplinas
           WHERE tenant_id = $1 AND codigo = $2`,
          [tenant_id, codigo]
        );
        if (existente.rows.length > 0) {
          throw new Error('Já existe uma disciplina com este código nesta escola');
        }
      }

      const res = await client.query(
        `INSERT INTO disciplinas (tenant_id, nome, codigo, carga_horaria, ativa)
         VALUES ($1, $2, $3, $4, true)
         RETURNING id, nome, codigo, carga_horaria, ativa, criado_em`,
        [tenant_id, nome, codigo || null, carga_horaria || null]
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
   * Atualiza uma disciplina existente (apenas dentro do mesmo tenant).
   */
  static async atualizarDisciplina(id, tenant_id, dados) {
    const camposPermitidos = ['nome', 'codigo', 'carga_horaria', 'ativa'];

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
      UPDATE disciplinas
      SET ${campos.join(', ')}
      WHERE id = $${idx} AND tenant_id = $${idx + 1}
      RETURNING id, nome, codigo, carga_horaria, ativa
    `;

    const res = await query(sql, valores);
    return res.rows[0] || null;
  }

  /**
   * Desativa uma disciplina (soft delete) dentro do tenant.
   */
  static async desativarDisciplina(id, tenant_id) {
    const res = await query(
      `UPDATE disciplinas SET ativa = false
       WHERE id = $1 AND tenant_id = $2
       RETURNING id, nome, ativa`,
      [id, tenant_id]
    );
    return res.rows[0] || null;
  }
}

module.exports = DisciplinaService;
