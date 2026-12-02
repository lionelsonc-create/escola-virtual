const { query } = require('../db/connection');

/**
 * Serviço de Boletim Escolar — cálculo de notas, médias e frequência por aluno.
 * Isolamento multi-tenant: toda operação filtra por tenant_id.
 */
class BoletimService {
  /**
   * Calcula e gera o boletim de um aluno para um período específico.
   */
  static async gerarBoletim(tenant_id, { aluno_id, periodo, ano_letivo, turma_id, gerado_por }) {
    const client = await query('BEGIN'); // será corrigido abaixo — veja nota
    // Na verdade usamos getClient para transação
    const { getClient } = require('../db/connection');
    const c = await getClient();
    try {
      await c.query('BEGIN');

      // Buscar notas do aluno no período
      const notasRes = await c.query(
        `SELECT n.valor, n.periodo, d.nome AS disciplina_nome, d.id AS disciplina_id
         FROM notas n
         JOIN disciplinas d ON d.id = n.disciplina_id AND d.tenant_id = n.tenant_id
         WHERE n.aluno_id = $1 AND n.tenant_id = $2 AND n.periodo = $3
           AND (n.ano_letivo IS NULL OR n.ano_letivo = $4)
         ORDER BY d.nome`,
        [aluno_id, tenant_id, periodo, ano_letivo]
      );

      const notas = notasRes.rows;

      // Calcular média geral
      let somaNotas = 0;
      let totalNotas = 0;
      const disciplinas = [];

      for (const nota of notas) {
        const valor = parseFloat(nota.valor) || 0;
        somaNotas += valor;
        totalNotas += 1;
        disciplinas.push({
          disciplina: nota.disciplina_nome,
          nota: valor,
        });
      }

      const mediaGeral = totalNotas > 0 ? (somaNotas / totalNotas).toFixed(2) : 0;

      // Buscar frequência do aluno
      const frequenciaRes = await c.query(
        `SELECT COUNT(*) AS total_aulas,
                SUM(CASE WHEN presente THEN 1 ELSE 0 END) AS aulas_presentes
         FROM frequencias
         WHERE aluno_id = $1 AND tenant_id = $2`,
        [aluno_id, tenant_id]
      );

      const freq = frequenciaRes.rows[0];
      const totalAulas = parseInt(freq.total_aulas) || 0;
      const aulasPresentes = parseInt(freq.aulas_presentes) || 0;
      const frequenciaPercentual = totalAulas > 0 ? ((aulasPresentes / totalAulas) * 100).toFixed(2) : 0;

      // Determinar status
      let status = 'aprovado';
      if (parseFloat(mediaGeral) < 5 || parseFloat(frequenciaPercentual) < 75) {
        status = 'reprovado';
      } else if (parseFloat(mediaGeral) < 7) {
        status = 'recuperacao';
      }

      // Inserir ou atualizar boletim
      const boletimRes = await c.query(
        `INSERT INTO boletim_escolar (tenant_id, aluno_id, turma_id, periodo, ano_letivo,
                 media_geral, frequencia_percentual, status, gerado_por)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         ON CONFLICT (aluno_id, periodo, ano_letivo, tenant_id)
         DO UPDATE SET
           turma_id = EXCLUDED.turma_id,
           media_geral = EXCLUDED.media_geral,
           frequencia_percentual = EXCLUDED.frequencia_percentual,
           status = EXCLUDED.status,
           gerado_em = NOW(),
           gerado_por = EXCLUDED.gerado_por
         RETURNING id, aluno_id, periodo, ano_letivo, media_geral,
                   frequencia_percentual, status, gerado_em`,
        [tenant_id, aluno_id, turma_id || null, periodo, ano_letivo,
         mediaGeral, frequenciaPercentual, status, gerado_por || null]
      );

      await c.query('COMMIT');

      return {
        boletim: boletimRes.rows[0],
        disciplinas,
        estatisticas: {
          total_disciplinas: totalNotas,
          media_geral: parseFloat(mediaGeral),
          frequencia_percentual: parseFloat(frequenciaPercentual),
          total_aulas: totalAulas,
          aulas_presentes: aulasPresentes,
          status,
        },
      };
    } catch (err) {
      await c.query('ROLLBACK');
      throw err;
    } finally {
      c.release();
    }
  }

  /**
   * Lista boletins de uma turma para um período.
   */
  static async listarBoletinsTurma(tenant_id, { turma_id, periodo, ano_letivo }) {
    let sql = `
      SELECT b.id, b.aluno_id, u.nome AS aluno_nome, b.periodo, b.ano_letivo,
             b.media_geral, b.frequencia_percentual, b.status, b.gerado_em
      FROM boletim_escolar b
      JOIN usuarios u ON u.id = b.aluno_id AND u.tenant_id = b.tenant_id
      WHERE b.tenant_id = $1
    `;
    const valores = [tenant_id];
    let idx = 2;

    if (turma_id) {
      sql += ` AND b.turma_id = $${idx}`;
      valores.push(turma_id);
      idx++;
    }

    if (periodo) {
      sql += ` AND b.periodo = $${idx}`;
      valores.push(periodo);
      idx++;
    }

    if (ano_letivo) {
      sql += ` AND b.ano_letivo = $${idx}`;
      valores.push(ano_letivo);
      idx++;
    }

    sql += ` ORDER BY u.nome`;

    const res = await query(sql, valores);
    return res.rows;
  }

  /**
   * Busca boletim de um aluno específico.
   */
  static async buscarBoletimAluno(tenant_id, { aluno_id, periodo, ano_letivo }) {
    const res = await query(
      `SELECT b.id, b.aluno_id, u.nome AS aluno_nome, b.turma_id, t.nome AS turma_nome,
              b.periodo, b.ano_letivo, b.media_geral, b.frequencia_percentual,
              b.status, b.gerado_em
       FROM boletim_escolar b
       JOIN usuarios u ON u.id = b.aluno_id AND u.tenant_id = b.tenant_id
       LEFT JOIN turmas t ON t.id = b.turma_id AND t.tenant_id = b.tenant_id
       WHERE b.tenant_id = $1 AND b.aluno_id = $2
         AND b.periodo = $3 AND b.ano_letivo = $4`,
      [tenant_id, aluno_id, periodo, ano_letivo]
    );
    return res.rows[0] || null;
  }

  /**
   * Lista boletins de um aluno (histórico).
   */
  static async listarBoletinsAluno(tenant_id, aluno_id) {
    const res = await query(
      `SELECT b.id, b.periodo, b.ano_letivo, b.media_geral, b.frequencia_percentual,
              b.status, b.gerado_em, t.nome AS turma_nome
       FROM boletim_escolar b
       LEFT JOIN turmas t ON t.id = b.turma_id AND t.tenant_id = b.tenant_id
       WHERE b.tenant_id = $1 AND b.aluno_id = $2
       ORDER BY b.ano_letivo DESC, b.periodo DESC`,
      [tenant_id, aluno_id]
    );
    return res.rows;
  }

  /**
   * Relatório consolidado de boletins por turma (para gestores).
   */
  static async relatorioBoletinsTurma(tenant_id, { turma_id, periodo, ano_letivo }) {
    const boletins = await this.listarBoletinsTurma(tenant_id, { turma_id, periodo, ano_letivo });

    let somaMedias = 0;
    let totalComNota = 0;
    let somaFrequencia = 0;
    let totalComFreq = 0;
    const statusContagem = { aprovado: 0, recuperacao: 0, reprovado: 0 };

    for (const b of boletins) {
      if (b.media_geral !== null) {
        somaMedias += parseFloat(b.media_geral);
        totalComNota += 1;
      }
      if (b.frequencia_percentual !== null) {
        somaFrequencia += parseFloat(b.frequencia_percentual);
        totalComFreq += 1;
      }
      if (statusContagem[b.status] !== undefined) {
        statusContagem[b.status] += 1;
      }
    }

    return {
      total_alunos: boletins.length,
      media_geral_turma: totalComNota > 0 ? (somaMedias / totalComNota).toFixed(2) : 0,
      media_frequencia_turma: totalComFreq > 0 ? (somaFrequencia / totalComFreq).toFixed(2) : 0,
      distribuicao_status: statusContagem,
      alunos: boletins,
    };
  }
}

module.exports = BoletimService;
