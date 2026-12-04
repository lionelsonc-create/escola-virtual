const { query, getClient } = require('../db/connection');

/**
 * Serviço de Questões — banco de questões para provas e avaliações.
 * Tipos: multipla_escolha, verdadeiro_falso, discursiva, associacao, lacuna.
 * Isolamento multi-tenant: toda operação filtra por tenant_id.
 */
class QuestaoService {
  /**
   * Lista questões de um tenant com filtros opcionais.
   */
  static async listarQuestoes(tenant_id, { disciplina_id, tipo, dificuldade, busca }) {
    let sql = `
      SELECT q.id, q.enunciado, q.tipo, q.alternativas, q.resposta_correta,
             q.gabarito, q.pontuacao, q.dificuldade, q.disciplina_id,
             d.nome AS disciplina_nome, q.criado_em
      FROM questoes q
      LEFT JOIN disciplinas d ON d.id = q.disciplina_id AND d.tenant_id = q.tenant_id
      WHERE q.tenant_id = $1
    `;
    const valores = [tenant_id];
    let idx = 2;

    if (disciplina_id) {
      sql += ` AND q.disciplina_id = $${idx}`;
      valores.push(disciplina_id);
      idx++;
    }

    if (tipo) {
      sql += ` AND q.tipo = $${idx}`;
      valores.push(tipo);
      idx++;
    }

    if (dificuldade) {
      sql += ` AND q.dificuldade = $${idx}`;
      valores.push(dificuldade);
      idx++;
    }

    if (busca) {
      sql += ` AND q.enunciado ILIKE $${idx}`;
      valores.push(`%${busca}%`);
      idx++;
    }

    sql += ` ORDER BY q.criado_em DESC`;

    const res = await query(sql, valores);
    return res.rows.map((q) => ({
      ...q,
      alternativas: q.alternativas ? (typeof q.alternativas === 'string' ? JSON.parse(q.alternativas) : q.alternativas) : [],
      gabarito: q.gabarito ? (typeof q.gabarito === 'string' ? JSON.parse(q.gabarito) : q.gabarito) : (q.resposta_correta ? [q.resposta_correta] : []),
    }));
  }

  /**
   * Busca uma questão pelo ID dentro de um tenant.
   */
  static async buscarQuestaoPorId(id, tenant_id) {
    const res = await query(
      `SELECT q.id, q.disciplina_id, q.enunciado, q.tipo, q.alternativas,
              q.resposta_correta, q.gabarito, q.pontuacao, q.dificuldade, q.criado_em,
              d.nome AS disciplina_nome
       FROM questoes q
       LEFT JOIN disciplinas d ON d.id = q.disciplina_id AND d.tenant_id = q.tenant_id
       WHERE q.id = $1 AND q.tenant_id = $2`,
      [id, tenant_id]
    );
    if (res.rows.length === 0) return null;
    const q = res.rows[0];
    return {
      ...q,
      alternativas: q.alternativas ? (typeof q.alternativas === 'string' ? JSON.parse(q.alternativas) : q.alternativas) : [],
      gabarito: q.gabarito ? (typeof q.gabarito === 'string' ? JSON.parse(q.gabarito) : q.gabarito) : (q.resposta_correta ? [q.resposta_correta] : []),
    };
  }

  /**
   * Cria uma nova questão vinculada a uma disciplina (opcional).
   */
  static async criarQuestao(tenant_id, { disciplina_id, enunciado, tipo, alternativas, resposta_correta, pontuacao, dificuldade, gabarito }) {
    const client = await getClient();
    try {
      await client.query('BEGIN');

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

      const alternativasJson = alternativas ? JSON.stringify(alternativas) : '[]';
      const gabaritoArray = Array.isArray(gabarito) && gabarito.length > 0
        ? gabarito
        : (resposta_correta ? [resposta_correta] : []);

      const res = await client.query(
        `INSERT INTO questoes (tenant_id, disciplina_id, enunciado, tipo, alternativas, resposta_correta, gabarito, pontuacao, dificuldade)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING id, disciplina_id, enunciado, tipo, alternativas, resposta_correta, gabarito, pontuacao, dificuldade, criado_em`,
        [
          tenant_id, disciplina_id || null, enunciado, tipo || 'multipla_escolha',
          alternativasJson, resposta_correta || null, JSON.stringify(gabaritoArray), pontuacao || 1, dificuldade || 'medio',
        ]
      );

      await client.query('COMMIT');
      const resultado = res.rows[0];
      return {
        ...resultado,
        alternativas: typeof resultado.alternativas === 'string' ? JSON.parse(resultado.alternativas) : resultado.alternativas,
      };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  /**
   * Atualiza uma questão existente (dentro do mesmo tenant).
   */
  static async atualizarQuestao(id, tenant_id, dados, usuario_id = null) {
    const camposPermitidos = ['enunciado', 'tipo', 'alternativas', 'resposta_correta', 'gabarito', 'pontuacao', 'dificuldade', 'disciplina_id'];

    const campos = [];
    const valores = [];
    let idx = 1;

    for (const campo of camposPermitidos) {
      if (dados[campo] !== undefined) {
        let valor = dados[campo];
        if (campo === 'alternativas' && valor !== null) {
          valor = JSON.stringify(valor);
        }
        if (campo === 'gabarito' && valor !== null) {
          valor = JSON.stringify(Array.isArray(valor) ? valor : []);
        }
        campos.push(`${campo} = $${idx}`);
        valores.push(valor);
        idx++;
      }
    }

    if (campos.length === 0) {
      throw new Error('Nenhum campo para atualizar');
    }

    if (dados.disciplina_id !== undefined) {
      const disciplina = await query(
        'SELECT id FROM disciplinas WHERE id = $1 AND tenant_id = $2',
        [dados.disciplina_id, tenant_id]
      );
      if (disciplina.rows.length === 0) {
        throw new Error('Disciplina não encontrada nesta escola');
      }
    }

    // Registrar alteração de gabarito em histórico de auditoria.
    // Guarda o gabarito ANTERIOR (para rastrear o que mudou) e quem alterou.
    if (dados.gabarito !== undefined) {
      const anterior = await query(
        'SELECT gabarito FROM questoes WHERE id = $1 AND tenant_id = $2',
        [id, tenant_id]
      );
      if (anterior.rows.length === 0) return null;

      const valorAnterior = anterior.rows[0].gabarito;
      const gabaritoAnterior = Array.isArray(valorAnterior)
        ? valorAnterior
        : (typeof valorAnterior === 'string' ? JSON.parse(valorAnterior) : []);

      await query(
        `INSERT INTO historico_gabaritos (tenant_id, questao_id, gabarito, alterado_por, criado_em)
         VALUES ($1, $2, $3, $4, NOW())`,
        [tenant_id, id, JSON.stringify(gabaritoAnterior), usuario_id]
      );
    }

    valores.push(id, tenant_id);
    const sql = `
      UPDATE questoes
      SET ${campos.join(', ')}
      WHERE id = $${idx} AND tenant_id = $${idx + 1}
      RETURNING id, enunciado, tipo, alternativas, resposta_correta, gabarito,
                pontuacao, dificuldade, disciplina_id
    `;

    const res = await query(sql, valores);
    if (res.rows.length === 0) return null;
    const q = res.rows[0];
    return {
      ...q,
      alternativas: q.alternativas ? (typeof q.alternativas === 'string' ? JSON.parse(q.alternativas) : q.alternativas) : [],
      gabarito: q.gabarito ? (typeof q.gabarito === 'string' ? JSON.parse(q.gabarito) : q.gabarito) : [],
    };
  }

  /**
   * Remove uma questão dentro do tenant.
   */
  static async removerQuestao(id, tenant_id) {
    const res = await query(
      `DELETE FROM questoes WHERE id = $1 AND tenant_id = $2 RETURNING id`,
      [id, tenant_id]
    );
    return res.rows[0] || null;
  }

  /**
   * Sorteia questões para uma avaliação.
   * Retorna N questões aleatórias do tenant, opcionalmente filtradas por disciplina/tipo/dificuldade.
   */
  static async sortearQuestoes(tenant_id, { quantidade, disciplina_id, tipo, dificuldade }) {
    let sql = `
      SELECT id, enunciado, tipo, alternativas, resposta_correta, gabarito, pontuacao, dificuldade
      FROM questoes
      WHERE tenant_id = $1
    `;
    const valores = [tenant_id];
    let idx = 2;

    if (disciplina_id) {
      sql += ` AND disciplina_id = $${idx}`;
      valores.push(disciplina_id);
      idx++;
    }

    if (tipo) {
      sql += ` AND tipo = $${idx}`;
      valores.push(tipo);
      idx++;
    }

    if (dificuldade) {
      sql += ` AND dificuldade = $${idx}`;
      valores.push(dificuldade);
      idx++;
    }

    sql += ` ORDER BY RANDOM() LIMIT $${idx}`;
    valores.push(quantidade);

    const res = await query(sql, valores);
    return res.rows.map((q) => ({
      ...q,
      alternativas: q.alternativas ? (typeof q.alternativas === 'string' ? JSON.parse(q.alternativas) : q.alternativas) : [],
      gabarito: q.gabarito ? (typeof q.gabarito === 'string' ? JSON.parse(q.gabarito) : q.gabarito) : (q.resposta_correta ? [q.resposta_correta] : []),
    }));
  }
}

module.exports = QuestaoService;
