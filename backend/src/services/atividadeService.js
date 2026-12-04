const { query, getClient } = require('../db/connection');

/**
 * Serviço de Atividades / Tarefas — vinculadas a salas virtuais.
 * Suporta tipos: tarefa, prova, questionario.
 * Isolamento multi-tenant: toda operação filtra por tenant_id.
 */
class AtividadeService {
  /**
   * Lista atividades de uma sala com filtros opcionais.
   */
  static async listarAtividades(sala_id, tenant_id, { tipo, publicado, busca }) {
    let sql = `
      SELECT id, titulo, descricao, tipo, instrucoes, prazo_entrega,
             pontuacao_maxima, permite_arquivo, publicado, criado_em
      FROM atividades
      WHERE sala_id = $1 AND tenant_id = $2
    `;
    const valores = [sala_id, tenant_id];
    let idx = 3;

    if (tipo) {
      sql += ` AND tipo = $${idx}`;
      valores.push(tipo);
      idx++;
    }

    if (publicado !== undefined) {
      sql += ` AND publicado = $${idx}`;
      valores.push(publicado === 'true');
      idx++;
    }

    if (busca) {
      sql += ` AND (titulo ILIKE $${idx} OR descricao ILIKE $${idx})`;
      valores.push(`%${busca}%`);
      idx++;
    }

    sql += ` ORDER BY prazo_entrega ASC NULLS LAST, criado_em DESC`;

    const res = await query(sql, valores);
    return res.rows;
  }

  /**
   * Busca uma atividade pelo ID dentro de um tenant.
   */
  static async buscarAtividadePorId(id, tenant_id) {
    const res = await query(
      `SELECT id, sala_id, disciplina_id, titulo, descricao, tipo, instrucoes,
              prazo_entrega, pontuacao_maxima, permite_arquivo, publicado, criado_em
       FROM atividades
       WHERE id = $1 AND tenant_id = $2`,
      [id, tenant_id]
    );
    return res.rows[0] || null;
  }

  /**
   * Cria uma nova atividade vinculada a uma sala.
   * Valida que a sala pertence ao tenant.
   */
  static async criarAtividade(tenant_id, { sala_id, disciplina_id, titulo, nome, descricao, tipo, instrucoes, prazo_entrega, pontuacao_maxima, permite_arquivo }) {
    const tituloAtividade = titulo || nome;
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

      // Validar disciplina (se informada) pertence ao tenant
      if (disciplina_id) {
        const disciplina = await client.query(
          'SELECT id FROM disciplinas WHERE id = $1 AND tenant_id = $2',
          [disciplina_id, tenant_id]
        );
        if (disciplina.rows.length === 0) {
          throw new Error('Disciplina não encontrada nesta escola');
        }
      }

      const res = await client.query(
        `INSERT INTO atividades (tenant_id, sala_id, disciplina_id, titulo, descricao, tipo, instrucoes, prazo_entrega, pontuacao_maxima, permite_arquivo, publicado)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, false)
         RETURNING id, sala_id, disciplina_id, titulo, descricao, tipo, instrucoes, prazo_entrega, pontuacao_maxima, permite_arquivo, publicado, criado_em`,
        [
          tenant_id, sala_id, disciplina_id || null, tituloAtividade, descricao || null,
          tipo || 'tarefa', instrucoes || null, prazo_entrega || null,
          pontuacao_maxima || 100, permite_arquivo !== false,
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
   * Atualiza uma atividade existente (dentro do mesmo tenant).
   */
  static async atualizarAtividade(id, tenant_id, dados) {
    const camposPermitidos = [
      'titulo', 'descricao', 'tipo', 'instrucoes', 'prazo_entrega',
      'pontuacao_maxima', 'permite_arquivo', 'publicado'
    ];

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
      UPDATE atividades
      SET ${campos.join(', ')}
      WHERE id = $${idx} AND tenant_id = $${idx + 1}
      RETURNING id, titulo, descricao, tipo, instrucoes, prazo_entrega,
                pontuacao_maxima, permite_arquivo, publicado
    `;

    const res = await query(sql, valores);
    return res.rows[0] || null;
  }

  /**
   * Despublica uma atividade (torna invisível para alunos).
   */
  static despublicarAtividade(id, tenant_id) {
    return this.atualizarAtividade(id, tenant_id, { publicado: false });
  }

  /**
   * Publica uma atividade (torna visível para alunos).
   */
  static publicarAtividade(id, tenant_id) {
    return this.atualizarAtividade(id, tenant_id, { publicado: true });
  }

  /**
   * Conta quantas entregas estão vinculadas a uma atividade.
   */
  static async contarEntregas(atividade_id, tenant_id) {
    const res = await query(
      `SELECT COUNT(*) AS total FROM entregas
       WHERE atividade_id = $1 AND tenant_id = $2`,
      [atividade_id, tenant_id]
    );
    return parseInt(res.rows[0].total, 10);
  }

  /**
   * Conta entregas por status de uma atividade.
   */
  static async contarEntregasPorStatus(atividade_id, tenant_id) {
    const res = await query(
      `SELECT status, COUNT(*) AS total FROM entregas
       WHERE atividade_id = $1 AND tenant_id = $2
       GROUP BY status`,
      [atividade_id, tenant_id]
    );
    const resultado = {};
    for (const row of res.rows) {
      resultado[row.status] = parseInt(row.total, 10);
    }
    return resultado;
  }
}

module.exports = AtividadeService;
