const { query, getClient } = require('../db/connection');

/**
 * Serviço de Exercícios Interativos — questões vinculadas a aulas.
 * Suporta tipos: multipla_escolha, verdadeiro_falso, discursiva.
 * Isolamento multi-tenant: toda operação filtra por tenant_id.
 */
class ExercicioInterativoService {
  /**
   * Lista exercícios de uma aula.
   */
  static async listarExercicios(aula_id, tenant_id) {
    const res = await query(
      `SELECT id, enunciado, tipo, alternativas, resposta_correta, pontuacao, criado_em
       FROM exercicios_interativos
       WHERE aula_id = $1 AND tenant_id = $2
       ORDER BY criado_em ASC`,
      [aula_id, tenant_id]
    );
    return res.rows;
  }

  /**
   * Busca um exercício pelo ID dentro de um tenant.
   */
  static async buscarExercicioPorId(id, tenant_id) {
    const res = await query(
      `SELECT id, aula_id, enunciado, tipo, alternativas, resposta_correta, pontuacao, criado_em
       FROM exercicios_interativos
       WHERE id = $1 AND tenant_id = $2`,
      [id, tenant_id]
    );
    return res.rows[0] || null;
  }

  /**
   * Cria um novo exercício vinculado a uma aula.
   * Valida que a aula pertence ao tenant.
   */
  static async criarExercicio(tenant_id, { aula_id, enunciado, tipo, alternativas, resposta_correta, pontuacao }) {
    const client = await getClient();
    try {
      await client.query('BEGIN');

      // Validar aula pertence ao tenant
      const aula = await client.query(
        'SELECT id FROM aulas WHERE id = $1 AND tenant_id = $2',
        [aula_id, tenant_id]
      );
      if (aula.rows.length === 0) {
        throw new Error('Aula não encontrada nesta escola');
      }

      // Preparar alternativas como JSONB
      const alternativasJson = alternativas ? JSON.stringify(alternativas) : '[]';

      const res = await client.query(
        `INSERT INTO exercicios_interativos (tenant_id, aula_id, enunciado, tipo, alternativas, resposta_correta, pontuacao)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING id, aula_id, enunciado, tipo, alternativas, resposta_correta, pontuacao, criado_em`,
        [
          tenant_id, aula_id, enunciado, tipo || 'multipla_escolha',
          alternativasJson, resposta_correta || null, pontuacao || 10,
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
   * Atualiza um exercício existente (dentro do mesmo tenant).
   */
  static async atualizarExercicio(id, tenant_id, dados) {
    const camposPermitidos = ['enunciado', 'tipo', 'alternativas', 'resposta_correta', 'pontuacao'];

    const campos = [];
    const valores = [];
    let idx = 1;

    for (const campo of camposPermitidos) {
      if (dados[campo] !== undefined) {
        let valor = dados[campo];
        if (campo === 'alternativas' && valor !== null) {
          valor = JSON.stringify(valor);
        }
        campos.push(`${campo} = $${idx}`);
        valores.push(valor);
        idx++;
      }
    }

    if (campos.length === 0) {
      throw new Error('Nenhum campo para atualizar');
    }

    valores.push(id, tenant_id);
    const sql = `
      UPDATE exercicios_interativos
      SET ${campos.join(', ')}
      WHERE id = $${idx} AND tenant_id = $${idx + 1}
      RETURNING id, enunciado, tipo, alternativas, resposta_correta, pontuacao
    `;

    const res = await query(sql, valores);
    return res.rows[0] || null;
  }

  /**
   * Desativa (remove) um exercício dentro do tenant.
   */
  static async desativarExercicio(id, tenant_id) {
    const res = await query(
      `DELETE FROM exercicios_interativos
       WHERE id = $1 AND tenant_id = $2
       RETURNING id`,
      [id, tenant_id]
    );
    return res.rows[0] || null;
  }
}

module.exports = ExercicioInterativoService;
