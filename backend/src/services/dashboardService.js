const { query } = require('../db/connection');
const { normalizarGabarito, corrigirResposta } = require('../utils/correcao');

/**
 * Serviço de Dashboard — métricas e indicadores para professores e gestores.
 * Isolamento multi-tenant: toda operação filtra por tenant_id.
 */
class DashboardService {
  /**
   * Métricas gerais da escola (para gestores/admin).
   */
  static async metricasEscola(tenant_id) {
    const [totalAlunos, totalProfessores, totalTurmas, totalDisciplinas, totalSalas] =
      await Promise.all([
        query(
          `SELECT COUNT(*) AS total FROM usuarios u
           JOIN usuario_perfis up ON up.usuario_id = u.id AND up.ativo = true
           JOIN perfis p ON p.id = up.perfil_id
           WHERE u.tenant_id = $1 AND u.ativo = true AND p.nome = 'aluno'`,
          [tenant_id]
        ),
        query(
          `SELECT COUNT(*) AS total FROM usuarios u
           JOIN usuario_perfis up ON up.usuario_id = u.id AND up.ativo = true
           JOIN perfis p ON p.id = up.perfil_id
           WHERE u.tenant_id = $1 AND u.ativo = true AND p.nome = 'professor'`,
          [tenant_id]
        ),
        query(
          'SELECT COUNT(*) AS total FROM turmas WHERE tenant_id = $1 AND ativa = true',
          [tenant_id]
        ),
        query(
          'SELECT COUNT(*) AS total FROM disciplinas WHERE tenant_id = $1 AND ativa = true',
          [tenant_id]
        ),
        query(
          'SELECT COUNT(*) AS total FROM salas_virtuais WHERE tenant_id = $1 AND ativa = true',
          [tenant_id]
        ),
      ]);

    return {
      total_alunos: parseInt(totalAlunos.rows[0].total),
      total_professores: parseInt(totalProfessores.rows[0].total),
      total_turmas: parseInt(totalTurmas.rows[0].total),
      total_disciplinas: parseInt(totalDisciplinas.rows[0].total),
      total_salas: parseInt(totalSalas.rows[0].total),
    };
  }

  /**
   * Desempenho por turma (para professores e gestores).
   */
    static async desempenhoPorTurma(tenant_id, { turma_id, periodo, ano_letivo }) {
    let sql = `
      SELECT t.id, t.nome AS turma_nome,
             COUNT(m.id) AS total_matriculas,
             AVG(n.valor)::DECIMAL(5,2) AS media_notas,
             COUNT(DISTINCT n.disciplina_id) AS disciplinas_com_nota
      FROM turmas t
      LEFT JOIN matriculas m ON m.turma_id = t.id AND m.tenant_id = t.tenant_id AND m.status = 'ativa'
      LEFT JOIN notas n ON n.aluno_id = m.aluno_id AND n.tenant_id = m.tenant_id
    `;
    const valores = [tenant_id];
    let idx = 2;

    if (periodo) {
      sql += ` AND n.periodo = $${idx}`;
      valores.push(periodo);
      idx++;
    }

    if (ano_letivo) {
      sql += ` AND (n.ano_letivo IS NULL OR n.ano_letivo = $${idx})`;
      valores.push(ano_letivo);
      idx++;
    }

    sql += ` WHERE t.tenant_id = $1`;

    if (turma_id) {
      sql += ` AND t.id = $${idx}`;
      valores.push(turma_id);
      idx++;
    }

    sql += ` GROUP BY t.id, t.nome ORDER BY t.nome`;

    const res = await query(sql, valores);
    return res.rows;
  }

  /**
   * Desempenho por disciplina (para professores e gestores).
   */
  static async desempenhoPorDisciplina(tenant_id, { disciplina_id, periodo, ano_letivo }) {
    let sql = `
      SELECT d.id, d.nome AS disciplina_nome,
             COUNT(n.id) AS total_notas,
             AVG(n.valor)::DECIMAL(5,2) AS media_notas,
             MIN(n.valor) AS nota_minima,
             MAX(n.valor) AS nota_maxima
      FROM disciplinas d
      LEFT JOIN notas n ON n.disciplina_id = d.id AND n.tenant_id = d.tenant_id
    `;
    const valores = [tenant_id];
    let idx = 2;

    if (periodo) {
      sql += ` AND n.periodo = $${idx}`;
      valores.push(periodo);
      idx++;
    }

    if (ano_letivo) {
      sql += ` AND (n.ano_letivo IS NULL OR n.ano_letivo = $${idx})`;
      valores.push(ano_letivo);
      idx++;
    }

    sql += ` WHERE d.tenant_id = $1 AND d.ativa = true`;

    if (disciplina_id) {
      sql += ` AND d.id = $${idx}`;
      valores.push(disciplina_id);
      idx++;
    }

    sql += ` GROUP BY d.id, d.nome ORDER BY d.nome`;

    const res = await query(sql, valores);
    return res.rows;
  }

  /**
   * Frequência por turma (para professores e gestores).
   */
  static async frequenciaPorTurma(tenant_id, { turma_id }) {
    let sql = `
      SELECT t.id, t.nome AS turma_nome,
             COUNT(f.id) AS total_registros,
             SUM(CASE WHEN f.presente THEN 1 ELSE 0 END) AS presencas,
             ROUND(
               SUM(CASE WHEN f.presente THEN 1 ELSE 0 END)::DECIMAL /
               NULLIF(COUNT(f.id), 0) * 100, 2
             ) AS percentual_presenca
      FROM turmas t
      LEFT JOIN frequencias f ON f.turma_id = t.id AND f.tenant_id = t.tenant_id
      WHERE t.tenant_id = $1
    `;
    const valores = [tenant_id];
    let idx = 2;

    if (turma_id) {
      sql += ` AND t.id = $${idx}`;
      valores.push(turma_id);
      idx++;
    }

    sql += ` GROUP BY t.id, t.nome ORDER BY t.nome`;

    const res = await query(sql, valores);
    return res.rows;
  }

  /**
   * Alunos com desempenho baixo (para intervenção pedagógica).
   */
  static async alunosDesempenhoBaixo(tenant_id, { limiteMedia = 6, periodo, ano_letivo }) {
    let sql = `
      SELECT u.id, u.nome AS aluno_nome, t.nome AS turma_nome,
             AVG(n.valor)::DECIMAL(5,2) AS media_notas
      FROM usuarios u
      JOIN matriculas m ON m.aluno_id = u.id AND m.tenant_id = u.tenant_id AND m.status = 'ativa'
      JOIN turmas t ON t.id = m.turma_id AND t.tenant_id = m.tenant_id
      JOIN notas n ON n.aluno_id = u.id AND n.tenant_id = u.tenant_id
    `;
    const valores = [tenant_id];
    let idx = 2;

    if (periodo) {
      sql += ` AND n.periodo = $${idx}`;
      valores.push(periodo);
      idx++;
    }

    if (ano_letivo) {
      sql += ` AND (n.ano_letivo IS NULL OR n.ano_letivo = $${idx})`;
      valores.push(ano_letivo);
      idx++;
    }

    sql += ` WHERE u.tenant_id = $1 AND u.ativo = true
             GROUP BY u.id, u.nome, t.nome
             HAVING AVG(n.valor) < $${idx}
             ORDER BY media_notas ASC`;
    valores.push(limiteMedia);

    const res = await query(sql, valores);
    return res.rows;
  }

  /**
   * Evolução de notas ao longo do tempo (para gráficos).
   */
  static async evolucaoNotas(tenant_id, { aluno_id, disciplina_id }) {
    let sql = `
      SELECT n.periodo, n.ano_letivo,
             AVG(n.valor)::DECIMAL(5,2) AS media_periodo
      FROM notas n
      WHERE n.tenant_id = $1
    `;
    const valores = [tenant_id];
    let idx = 2;

    if (aluno_id) {
      sql += ` AND n.aluno_id = $${idx}`;
      valores.push(aluno_id);
      idx++;
    }

    if (disciplina_id) {
      sql += ` AND n.disciplina_id = $${idx}`;
      valores.push(disciplina_id);
      idx++;
    }

    sql += ` GROUP BY n.periodo, n.ano_letivo
             ORDER BY n.ano_letivo, n.periodo`;

    const res = await query(sql, valores);
    return res.rows;
  }

  /**
   * Desempenho por questao (acertos/erros) - para relatorios de gabarito.
   * GET /dashboard/desempenho-questao?questao_id=...
   */
  static async desempenhoPorQuestao(tenant_id, { questao_id }) {
    let sql = `
      SELECT q.id, q.enunciado, q.tipo, q.pontuacao, q.dificuldade, q.alternativas,
             q.gabarito, q.resposta_correta,
             ta.id AS tentativa_id, r.id AS resposta_id, r.resposta, r.respondido_em
      FROM questoes q
      LEFT JOIN avaliacao_questoes aq ON aq.questao_id = q.id AND aq.tenant_id = q.tenant_id
      LEFT JOIN tentativas_avaliacao ta ON ta.avaliacao_id = aq.avaliacao_id AND ta.tenant_id = q.tenant_id AND ta.status = 'finalizada'
      LEFT JOIN respostas_avaliacao r ON r.tentativa_id = ta.id AND r.tenant_id = q.tenant_id AND r.questao_id = q.id
      WHERE q.tenant_id = $1
    `;
    const valores = [tenant_id];
    let idx = 2;
    if (questao_id) {
      sql += ` AND q.id = $${idx}`;
      valores.push(questao_id);
      idx++;
    }
    sql += ` ORDER BY q.criado_em DESC`;

    const res = await query(sql, valores);
    const porQuestao = new Map();

    for (const row of res.rows) {
      const qid = row.id;
      if (!porQuestao.has(qid)) {
        porQuestao.set(qid, {
          questao_id: qid,
          enunciado: row.enunciado,
          tipo: row.tipo,
          pontuacao: row.pontuacao,
          dificuldade: row.dificuldade,
          gabarito: normalizarGabarito(row.gabarito, row.resposta_correta),
          tentativas_finalizadas: 0,
          acertos: 0,
          erros: 0,
          _tentativas: new Set(),
        });
      }
      const info = porQuestao.get(qid);
      if (row.tentativa_id) {
        info._tentativas.add(row.tentativa_id);
        if (row.resposta_id) {
          const correto = corrigirResposta({
            tipo: row.tipo,
            gabarito: row.gabarito,
            resposta_correta: row.resposta_correta,
            resposta: row.resposta,
          });
          if (correto === true) info.acertos += 1;
          else if (correto === false) info.erros += 1;
        }
      }
    }

    return Array.from(porQuestao.values()).map(({ _tentativas, ...info }) => ({
      ...info,
      tentativas_finalizadas: _tentativas.size,
    }));
  }

  /**
   * Dashboard do professor — turmas que ele leciona e desempenho.
   */
  static async dashboardProfessor(tenant_id, professor_id) {
    // Buscar salas do professor
    const salas = await query(
      `SELECT s.id, s.nome AS sala_nome, t.nome AS turma_nome, d.nome AS disciplina_nome
       FROM salas_virtuais s
       LEFT JOIN turmas t ON t.id = s.turma_id AND t.tenant_id = s.tenant_id
       LEFT JOIN disciplinas d ON d.id = s.disciplina_id AND d.tenant_id = s.tenant_id
       WHERE s.tenant_id = $1 AND s.professor_id = $2 AND s.ativa = true`,
      [tenant_id, professor_id]
    );

    // Contar alunos por sala
    const salasComAlunos = await Promise.all(
      salas.rows.map(async (sala) => {
        const alunos = await query(
          `SELECT COUNT(*) AS total FROM sala_alunos
           WHERE sala_id = $1 AND tenant_id = $2`,
          [sala.id, tenant_id]
        );
        return { ...sala, total_alunos: parseInt(alunos.rows[0].total) };
      })
    );

    return {
      total_salas: salasComAlunos.length,
      salas: salasComAlunos,
    };
  }
}

module.exports = DashboardService;
