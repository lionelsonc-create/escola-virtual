const { query, getClient } = require('../db/connection');

/**
 * Serviço de Módulos — unidades didáticas dentro de uma sala virtual.
 * Isolamento multi-tenant: toda operação filtra por tenant_id.
 */
class ModuloService {
  /**
   * Lista módulos de uma sala, ordenados por ordem de exibição.
   */
  static async listarModulos(sala_id, tenant_id, { ativo, busca }) {
    let sql = `
      SELECT id, nome, descricao, ordem, ativo, criado_em
      FROM modulos
      WHERE sala_id = $1 AND tenant_id = $2
    `;
    const valores = [sala_id, tenant_id];
    let idx = 3;

    if (ativo !== undefined) {
      sql += ` AND ativo = $${idx}`;
      valores.push(ativo === 'true');
      idx++;
    }

    if (busca) {
      sql += ` AND nome ILIKE $${idx}`;
      valores.push(`%${busca}%`);
      idx++;
    }

    sql += ` ORDER BY ordem ASC, nome ASC`;

    const res = await query(sql, valores);
    return res.rows;
  }

  /**
   * Busca um módulo pelo ID dentro de um tenant.
   */
  static async buscarModuloPorId(id, tenant_id) {
    const res = await query(
      `SELECT id, sala_id, nome, descricao, ordem, ativo, criado_em
       FROM modulos
       WHERE id = $1 AND tenant_id = $2`,
      [id, tenant_id]
    );
    return res.rows[0] || null;
  }

  /**
   * Cria um novo módulo vinculado a uma sala.
   * Valida que a sala pertence ao tenant.
   */
  static async criarModulo(tenant_id, { sala_id, nome, descricao, ordem }) {
    const client = await getClient();
    try {
      await client.query('BEGIN');

      // Validar sala pertence ao tenant
      const sala = await client.query(
        'SELECT id FROM salas_virtuais WHERE id = $1 AND tenant_id = $2',
        [sala_id, tenant_id]
      );
      if (sala.rows.length === 0) {
        throw new Error('Sala não encontrada nesta escola');
      }

      // Se ordem não informada, usar próximo número disponível
      let ordemFinal = ordem;
      if (!ordemFinal) {
        const maxOrdem = await client.query(
          'SELECT COALESCE(MAX(ordem), 0) AS max FROM modulos WHERE sala_id = $1 AND tenant_id = $2',
          [sala_id, tenant_id]
        );
        ordemFinal = maxOrdem.rows[0].max + 1;
      }

      const res = await client.query(
        `INSERT INTO modulos (tenant_id, sala_id, nome, descricao, ordem, ativo)
         VALUES ($1, $2, $3, $4, $5, true)
         RETURNING id, sala_id, nome, descricao, ordem, ativo, criado_em`,
        [tenant_id, sala_id, nome, descricao || null, ordemFinal]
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
   * Atualiza um módulo existente (dentro do mesmo tenant).
   */
  static async atualizarModulo(id, tenant_id, dados) {
    const camposPermitidos = ['nome', 'descricao', 'ordem', 'ativo'];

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
      UPDATE modulos
      SET ${campos.join(', ')}
      WHERE id = $${idx} AND tenant_id = $${idx + 1}
      RETURNING id, nome, descricao, ordem, ativo
    `;

    const res = await query(sql, valores);
    return res.rows[0] || null;
  }

  /**
   * Desativa um módulo (soft delete) dentro do tenant.
   */
  static async desativarModulo(id, tenant_id) {
    const res = await query(
      `UPDATE modulos SET ativo = false
       WHERE id = $1 AND tenant_id = $2
       RETURNING id, nome, ativo`,
      [id, tenant_id]
    );
    return res.rows[0] || null;
  }

  /**
   * Conta quantas aulas estão em um módulo.
   */
  static async contarAulas(modulo_id, tenant_id) {
    const res = await query(
      `SELECT COUNT(*) AS total FROM aulas
       WHERE modulo_id = $1 AND tenant_id = $2`,
      [modulo_id, tenant_id]
    );
    return parseInt(res.rows[0].total, 10);
  }
}

module.exports = ModuloService;
