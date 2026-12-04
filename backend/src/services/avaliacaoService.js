const { query, getClient } = require('../db/connection');

/**
 * Serviço de Avaliações — provas montadas a partir de questões.
 * Suporta: tempo configurável, sorteio de questões, correção automática.
 * Isolamento multi-tenant: toda operação filtra por tenant_id.
 */
class AvaliacaoService {
  /**
   * Lista avaliações de um tenant com filtros opcionais.
   */
  static async listarAvaliacoes(tenant_id, { publicado, atividade_id, busca }) {
    let sql = `
      SELECT a.id, a.atividade_id, at.titulo AS atividade_nome, a.nome,
             a.tempo_minutos, a.sorteio_questoes, a.correcao_automatica,
             a.publicado, a.criado_em,
             COUNT(aq.questao_id) AS total_questoes
      FROM avaliacoes a
      LEFT JOIN atividades at ON at.id = a.atividade_id AND at.tenant_id = a.tenant_id
      LEFT JOIN avaliacao_questoes aq ON aq.avaliacao_id = a.id AND aq.tenant_id = a.tenant_id
      WHERE a.tenant_id = $1
    `;
    const valores = [tenant_id];
    let idx = 2;

    if (publicado !== undefined) {
      sql += ` AND a.publicado = $${idx}`;
      valores.push(publicado === 'true');
      idx++;
    }

    if (atividade_id) {
      sql += ` AND a.atividade_id = $${idx}`;
      valores.push(atividade_id);
      idx++;
    }

    if (busca) {
      sql += ` AND (a.nome ILIKE $${idx} OR at.titulo ILIKE $${idx})`;
      valores.push(`%${busca}%`);
      idx++;
    }

    sql += ` GROUP BY a.id, a.atividade_id, at.titulo, a.nome, a.tempo_minutos,
                 a.sorteio_questoes, a.correcao_automatica, a.publicado, a.criado_em
             ORDER BY a.criado_em DESC`;

    const res = await query(sql, valores);
    return res.rows;
  }

  /**
   * Busca uma avaliação pelo ID dentro de um tenant.
   */
  static async buscarAvaliacaoPorId(id, tenant_id) {
    const res = await query(
      `SELECT a.id, a.atividade_id, at.titulo AS atividade_nome, a.nome,
              a.tempo_minutos, a.sorteio_questoes, a.correcao_automatica,
              a.publicado, a.criado_em
       FROM avaliacoes a
       LEFT JOIN atividades at ON at.id = a.atividade_id AND at.tenant_id = a.tenant_id
       WHERE a.id = $1 AND a.tenant_id = $2`,
      [id, tenant_id]
    );
    return res.rows[0] || null;
  }

  /**
   * Busca questões vinculadas a uma avaliação.
   */
  static async listarQuestoesDaAvaliacao(avaliacao_id, tenant_id) {
    const res = await query(
      `SELECT aq.id, aq.questao_id, q.enunciado, q.tipo, q.alternativas,
              q.resposta_correta, q.pontuacao, q.dificuldade, aq.ordem
       FROM avaliacao_questoes aq
       JOIN questoes q ON q.id = aq.questao_id AND q.tenant_id = aq.tenant_id
       WHERE aq.avaliacao_id = $1 AND aq.tenant_id = $2
       ORDER BY aq.ordem ASC`,
      [avaliacao_id, tenant_id]
    );
    return res.rows.map((q) => ({
      ...q,
      alternativas: q.alternativas ? (typeof q.alternativas === 'string' ? JSON.parse(q.alternativas) : q.alternativas) : [],
    }));
  }

  /**
   * Cria uma nova avaliação vinculada a uma atividade.
   * Valida que a atividade pertence ao tenant.
   */
  static async criarAvaliacao(tenant_id, { atividade_id, nome, tempo_minutos, sorteio_questoes, correcao_automatica }) {
    const client = await getClient();
    try {
      await client.query('BEGIN');

      // Validar atividade pertence ao tenant
      const atividade = await client.query(
        'SELECT id FROM atividades WHERE id = $1 AND tenant_id = $2',
        [atividade_id, tenant_id]
      );
      if (atividade.rows.length === 0) {
        throw new Error('Atividade não encontrada nesta escola');
      }

      const res = await client.query(
        `INSERT INTO avaliacoes (tenant_id, atividade_id, nome, tempo_minutos, sorteio_questoes, correcao_automatica, publicado)
         VALUES ($1, $2, $3, $4, $5, $6, false)
         RETURNING id, atividade_id, nome, tempo_minutos, sorteio_questoes, correcao_automatica, publicado, criado_em`,
        [
          tenant_id, atividade_id, nome,
          tempo_minutos || null, sorteio_questoes || false, correcao_automatica !== false,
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
   * Vincula questões a uma avaliação.
   * Se sorteio_questoes for true, as questões são sorteadas automaticamente.
   */
  static async vincularQuestoes(avaliacao_id, tenant_id, { questao_ids, sortear, quantidade }) {
    const client = await getClient();
    try {
      await client.query('BEGIN');

      // Validar avaliação pertence ao tenant
      const avaliacao = await client.query(
        'SELECT id, sorteio_questoes FROM avaliacoes WHERE id = $1 AND tenant_id = $2',
        [avaliacao_id, tenant_id]
      );
      if (avaliacao.rows.length === 0) {
        throw new Error('Avaliação não encontrada');
      }

      let questoesParaVincular = [];

      if (sortear || avaliacao.rows[0].sorteio_questoes) {
        // Sortear questões
        const sorteadas = await this.sortearQuestoesParaAvaliacao(tenant_id, {
          quantidade: quantidade || 10,
        });
        questoesParaVincular = sorteadas.map((q) => q.id);
      } else if (questao_ids && questao_ids.length > 0) {
        // Validar que todas as questões pertencem ao tenant
        const questoesValidas = await client.query(
          `SELECT id FROM questoes WHERE id = ANY($1) AND tenant_id = $2`,
          [questao_ids, tenant_id]
        );
        questoesParaVincular = questoesValidas.rows.map((q) => q.id);
      } else {
        throw new Error('Informe questao_ids ou ative o sorteio');
      }

      // Remover vinculações existentes
      await client.query(
        'DELETE FROM avaliacao_questoes WHERE avaliacao_id = $1 AND tenant_id = $2',
        [avaliacao_id, tenant_id]
      );

      // Inserir novas vinculações com ordem
      for (let i = 0; i < questoesParaVincular.length; i++) {
        await client.query(
          `INSERT INTO avaliacao_questoes (tenant_id, avaliacao_id, questao_id, ordem)
           VALUES ($1, $2, $3, $4)`,
          [tenant_id, avaliacao_id, questoesParaVincular[i], i + 1]
        );
      }

      await client.query('COMMIT');
      return {
        avaliacao_id,
        total_questoes: questoesParaVincular.length,
        questoes: questoesParaVincular,
      };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  /**
   * Sorteia questões para uma avaliação (método auxiliar).
   */
  static async sortearQuestoesParaAvaliacao(tenant_id, { quantidade }) {
    const res = await query(
      `SELECT id FROM questoes
       WHERE tenant_id = $1
       ORDER BY RANDOM()
       LIMIT $2`,
      [tenant_id, quantidade]
    );
    return res.rows;
  }

  /**
   * Atualiza uma avaliação existente (dentro do mesmo tenant).
   */
  static async atualizarAvaliacao(id, tenant_id, dados) {
    const camposPermitidos = ['nome', 'tempo_minutos', 'sorteio_questoes', 'correcao_automatica', 'publicado'];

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
      UPDATE avaliacoes
      SET ${campos.join(', ')}
      WHERE id = $${idx} AND tenant_id = $${idx + 1}
      RETURNING id, nome, tempo_minutos, sorteio_questoes, correcao_automatica, publicado
    `;

    const res = await query(sql, valores);
    return res.rows[0] || null;
  }

  /**
   * Despublica uma avaliação (soft delete de visibilidade).
   */
  static despublicarAvaliacao(id, tenant_id) {
    return this.atualizarAvaliacao(id, tenant_id, { publicado: false });
  }

  /**
   * Publica uma avaliação (torna visível para alunos).
   */
  static publicarAvaliacao(id, tenant_id) {
    return this.atualizarAvaliacao(id, tenant_id, { publicado: true });
  }

  /**
   * Remove uma avaliação e suas vinculações de questões.
   */
  static async removerAvaliacao(id, tenant_id) {
    const client = await getClient();
    try {
      await client.query('BEGIN');

      await client.query(
        'DELETE FROM avaliacao_questoes WHERE avaliacao_id = $1 AND tenant_id = $2',
        [id, tenant_id]
      );

      const res = await client.query(
        `DELETE FROM avaliacoes WHERE id = $1 AND tenant_id = $2 RETURNING id`,
        [id, tenant_id]
      );

      await client.query('COMMIT');
      return res.rows[0] || null;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }
}

module.exports = AvaliacaoService;
