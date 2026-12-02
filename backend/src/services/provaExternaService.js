const { query } = require('../db/connection');

/**
 * Serviço de Provas Externas — acompanhamento de ENEM, simulados, vestibulares.
 * Isolamento multi-tenant: toda operação filtra por tenant_id.
 */
class ProvaExternaService {
  /**
   * Lista provas externas de um tenant.
   */
  static async listarProvasExternas(tenant_id, { tipo, ativo }) {
    let sql = `
      SELECT id, nome, tipo, data_aplicacao, disciplina, total_questoes,
             nota_maxima, descricao, ativo, criado_em
      FROM provas_externas
      WHERE tenant_id = $1
    `;
    const valores = [tenant_id];
    let idx = 2;

    if (tipo) {
      sql += ` AND tipo = $${idx}`;
      valores.push(tipo);
      idx++;
    }

    if (ativo !== undefined) {
      sql += ` AND ativo = $${idx}`;
      valores.push(ativo === 'true');
      idx++;
    }

    sql += ` ORDER BY data_aplicacao DESC`;

    const res = await query(sql, valores);
    return res.rows;
  }

  /**
   * Busca uma prova externa pelo ID.
   */
  static async buscarProvaExternaPorId(id, tenant_id) {
    const res = await query(
      `SELECT id, nome, tipo, data_aplicacao, disciplina, total_questoes,
              nota_maxima, descricao, ativo, criado_em
       FROM provas_externas
       WHERE id = $1 AND tenant_id = $2`,
      [id, tenant_id]
    );
    return res.rows[0] || null;
  }

  /**
   * Cria uma nova prova externa.
   */
  static async criarProvaExterna(tenant_id, { nome, tipo, data_aplicacao, disciplina, total_questoes, nota_maxima, descricao }) {
    const res = await query(
      `INSERT INTO provas_externas (tenant_id, nome, tipo, data_aplicacao, disciplina,
               total_questoes, nota_maxima, descricao, ativo)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, true)
       RETURNING id, nome, tipo, data_aplicacao, disciplina, total_questoes,
                 nota_maxima, descricao, ativo, criado_em`,
      [tenant_id, nome, tipo, data_aplicacao, disciplina || null,
       total_questoes || null, nota_maxima || null, descricao || null]
    );
    return res.rows[0];
  }

  /**
   * Registra resultado de prova externa para um aluno.
   */
  static async registrarResultado(tenant_id, { prova_externa_id, aluno_id, nota_obtida, posicao_ranking, observacoes }) {
    const prova = await query(
      'SELECT nota_maxima FROM provas_externas WHERE id = $1 AND tenant_id = $2',
      [prova_externa_id, tenant_id]
    );
    if (prova.rows.length === 0) {
      throw new Error('Prova externa não encontrada');
    }

    const notaMaxima = parseFloat(prova.rows[0].nota_maxima) || 0;
    const notaObtida = parseFloat(nota_obtida) || 0;
    const percentual = notaMaxima > 0 ? ((notaObtida / notaMaxima) * 100).toFixed(2) : 0;

    const res = await query(
      `INSERT INTO resultados_provas_externas (tenant_id, prova_externa_id, aluno_id,
               nota_obtida, nota_maxima, percentual, posicao_ranking, observacoes)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id, prova_externa_id, aluno_id, nota_obtida, nota_maxima,
                 percentual, posicao_ranking, observacoes, criado_em`,
      [tenant_id, prova_externa_id, aluno_id, notaObtida, notaMaxima, percentual,
       posicao_ranking || null, observacoes || null]
    );
    return res.rows[0];
  }

  /**
   * Lista resultados de uma prova externa.
   */
  static async listarResultadosProva(tenant_id, prova_externa_id) {
    const res = await query(
      `SELECT r.id, r.aluno_id, u.nome AS aluno_nome, r.nota_obtida, r.nota_maxima,
              r.percentual, r.posicao_ranking, r.observacoes, r.criado_em
       FROM resultados_provas_externas r
       JOIN usuarios u ON u.id = r.aluno_id AND u.tenant_id = r.tenant_id
       WHERE r.tenant_id = $1 AND r.prova_externa_id = $2
       ORDER BY r.nota_obtida DESC`,
      [tenant_id, prova_externa_id]
    );
    return res.rows;
  }

  /**
   * Relatório de provas externas por aluno.
   */
  static async resultadosPorAluno(tenant_id, aluno_id) {
    const res = await query(
      `SELECT r.id, p.nome AS prova_nome, p.tipo, p.data_aplicacao,
              r.nota_obtida, r.nota_maxima, r.percentual, r.posicao_ranking,
              r.observacoes, r.criado_em
       FROM resultados_provas_externas r
       JOIN provas_externas p ON p.id = r.prova_externa_id AND p.tenant_id = r.tenant_id
       WHERE r.tenant_id = $1 AND r.aluno_id = $2
       ORDER BY p.data_aplicacao DESC`,
      [tenant_id, aluno_id]
    );
    return res.rows;
  }

  /**
   * Estatísticas de provas externas da escola.
   */
  static async estatisticasProvasExternas(tenant_id) {
    const totalProvas = await query(
      'SELECT COUNT(*) AS total FROM provas_externas WHERE tenant_id = $1 AND ativo = true',
      [tenant_id]
    );

    const totalResultados = await query(
      'SELECT COUNT(*) AS total FROM resultados_provas_externas WHERE tenant_id = $1',
      [tenant_id]
    );

    const mediaGeral = await query(
      `SELECT AVG(percentual)::DECIMAL(5,2) AS media_percentual
       FROM resultados_provas_externas WHERE tenant_id = $1`,
      [tenant_id]
    );

    const porTipo = await query(
      `SELECT p.tipo, COUNT(r.id) AS total_resultados,
              AVG(r.percentual)::DECIMAL(5,2) AS media_percentual
       FROM provas_externas p
       LEFT JOIN resultados_provas_externas r ON r.prova_externa_id = p.id AND r.tenant_id = p.tenant_id
       WHERE p.tenant_id = $1
       GROUP BY p.tipo`,
      [tenant_id]
    );

    return {
      total_provas_ativas: parseInt(totalProvas.rows[0].total),
      total_resultados: parseInt(totalResultados.rows[0].total),
      media_percentual_geral: mediaGeral.rows[0].media_percentual || 0,
      distribuicao_por_tipo: porTipo.rows,
    };
  }
}

module.exports = ProvaExternaService;
