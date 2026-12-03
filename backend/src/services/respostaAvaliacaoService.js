const { query, getClient } = require('../db/connection');

/**
 * Serviço de Respostas de Avaliação — alunos respondem questões e o sistema corrige automaticamente.
 * Isolamento multi-tenant: toda operação filtra por tenant_id.
 */
class RespostaAvaliacaoService {
  /**
   * Inicia uma tentativa de avaliação para um aluno.
   * Cria um registro de tentativa com as questões sorteadas/vinculadas.
   */
  static async iniciarTentativa(tenant_id, { avaliacao_id, aluno_id }) {
    const client = await getClient();
    try {
      await client.query('BEGIN');

      // Validar avaliação pertence ao tenant e está publicada
      const avaliacao = await client.query(
        `SELECT a.id, a.nome, a.tempo_minutos, a.correcao_automatica, a.publicado,
                at.sala_id, s.nome AS sala_nome
         FROM avaliacoes a
         JOIN atividades at ON at.id = a.atividade_id AND at.tenant_id = a.tenant_id
         JOIN salas_virtuais s ON s.id = at.sala_id AND s.tenant_id = at.tenant_id
         WHERE a.id = $1 AND a.tenant_id = $2`,
        [avaliacao_id, tenant_id]
      );

      if (avaliacao.rows.length === 0) {
        throw new Error('Avaliação não encontrada ou não publicada');
      }

      const aval = avaliacao.rows[0];
      if (!aval.publicado) {
        throw new Error('Esta avaliação não está publicada');
      }

      // Verificar se já existe tentativa em andamento para este aluno
      const tentativaExistente = await client.query(
        `SELECT id, status, nota_final, started_at FROM tentativas_avaliacao
         WHERE avaliacao_id = $1 AND aluno_id = $2 AND tenant_id = $3
         ORDER BY started_at DESC LIMIT 1`,
        [avaliacao_id, aluno_id, tenant_id]
      );

      if (tentativaExistente.rows.length > 0) {
        const tent = tentativaExistente.rows[0];
        if (tent.status === 'em_andamento' && tent.nota_final === null) {
          // Retornar tentativa existente
          return {
            tentativa_id: tent.id,
            status: tent.status,
            nota_final: tent.nota_final,
            started_at: tent.started_at,
            mensagem: 'Tentativa já em andamento',
          };
        }
      }

      // Buscar questões vinculadas à avaliação
      questoes = await client.query(
        `SELECT aq.id, aq.questao_id, q.enunciado, q.tipo, q.alternativas,
                q.resposta_correta, q.pontuacao, q.dificuldade, aq.ordem
         FROM avaliacao_questoes aq
         JOIN questoes q ON q.id = aq.questao_id AND q.tenant_id = aq.tenant_id
         WHERE aq.avaliacao_id = $1 AND aq.tenant_id = $2
         ORDER BY aq.ordem ASC`,
        [avaliacao_id, tenant_id]
      );

      if (questoes.rows.length === 0) {
        throw new Error('Esta avaliação não possui questões vinculadas');
      }

      // Criar tentativa
      const resultado = await client.query(
        `INSERT INTO tentativas_avaliacao (tenant_id, avaliacao_id, aluno_id, status, started_at)
         VALUES ($1, $2, $3, 'em_andamento', NOW())
         RETURNING id, avaliacao_id, aluno_id, status, started_at`,
        [tenant_id, avaliacao_id, aluno_id]
      );

      const tentativaId = resultado.rows[0].id;

      await client.query('COMMIT');

      return {
        tentativa_id: tentativaId,
        avaliacao: {
          id: aval.id,
          nome: aval.nome,
          tempo_minutos: aval.tempo_minutos,
          correcao_automatica: aval.correcao_automatica,
          sala_id: aval.sala_id,
          sala_nome: aval.sala_nome,
        },
        questoes: questoes.rows.map((q) => ({
          id: q.id,
          questao_id: q.questao_id,
          enunciado: q.enunciado,
          tipo: q.tipo,
          alternativas: q.alternativas ? (typeof q.alternativas === 'string' ? JSON.parse(q.alternativas) : q.alternativas) : [],
          ordem: q.ordem,
          // resposta_correta NÃO é enviada para o aluno (apenas para correção)
        })),
        started_at: resultado.rows[0].started_at,
        mensagem: 'Tentativa iniciada com sucesso',
      };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  /**
   * Salvar resposta do aluno para uma questão da avaliação.
   */
  static async salvarResposta(tenant_id, { tentativa_id, questao_id, resposta }) {
    const client = await getClient();
    try {
      await client.query('BEGIN');

      // Validar tentativa pertence ao tenant e está em andamento
      const tentativa = await client.query(
        `SELECT id, status FROM tentativas_avaliacao
         WHERE id = $1 AND aluno_id = $2 AND tenant_id = $3`,
        [tentativa_id, null, tenant_id]
      );

      // Nota: precisamos do aluno_id, mas não foi passado. Buscar pela tentativa
      const tentativaInfo = await client.query(
        `SELECT id, aluno_id, status FROM tentativas_avaliacao WHERE id = $1 AND tenant_id = $2`,
        [tentativa_id, tenant_id]
      );

      if (tentativaInfo.rows.length === 0) {
        throw new Error('Tentativa não encontrada');
      }

      const tent = tentativaInfo.rows[0];
      if (tent.status !== 'em_andamento') {
        throw new Error('Tentativa já finalizada');
      }

      // Validar questão pertence à avaliação da tentativa
      const questaoNaAvaliacao = await client.query(
        `SELECT aq.questao_id FROM avaliacao_questoes aq
         JOIN tentativas_avaliacao ta ON ta.avaliacao_id = aq.avaliacao_id
         WHERE ta.id = $1 AND aq.questao_id = $2 AND aq.tenant_id = $3`,
        [tentativa_id, questao_id, tenant_id]
      );

      if (questaoNaAvaliacao.rows.length === 0) {
        throw new Error('Questão não pertence a esta avaliação');
      }

      // Salvar ou atualizar resposta
      const existente = await client.query(
        `SELECT id FROM respostas_avaliacao
         WHERE tentativa_id = $1 AND questao_id = $2 AND tenant_id = $3`,
        [tentativa_id, questao_id, tenant_id]
      );

      let resultado;
      if (existente.rows.length > 0) {
        resultado = await client.query(
          `UPDATE respostas_avaliacao
           SET resposta = $1, respondido_em = NOW()
           WHERE tentativa_id = $2 AND questao_id = $3 AND tenant_id = $4
           RETURNING id, tentativa_id, questao_id, resposta, respondido_em`,
          [resposta, tentativa_id, questao_id, tenant_id]
        );
      } else {
        resultado = await client.query(
          `INSERT INTO respostas_avaliacao (tenant_id, tentativa_id, questao_id, resposta, respondido_em)
           VALUES ($1, $2, $3, $4, NOW())
           RETURNING id, tentativa_id, questao_id, resposta, respondido_em`,
          [tenant_id, tentativa_id, questao_id, resposta]
        );
      }

      await client.query('COMMIT');
      return resultado.rows[0];
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  /**
   * Finalizar tentativa e corrigir automaticamente.
   * Calcula nota final com base nas respostas e respostas corretas.
   */
  static async finalizarTentativa(tenant_id, { tentativa_id }) {
    const client = await getClient();
    try {
      await client.query('BEGIN');

      // Buscar tentativa
      const tentativa = await client.query(
        `SELECT ta.id, ta.avaliacao_id, ta.aluno_id, ta.status, ta.nota_final, ta.finished_at,
                a.correcao_automatica
         FROM tentativas_avaliacao ta
         JOIN avaliacoes a ON a.id = ta.avaliacao_id AND a.tenant_id = ta.tenant_id
         WHERE ta.id = $1 AND ta.tenant_id = $2`,
        [tentativa_id, tenant_id]
      );

      if (tentativa.rows.length === 0) {
        throw new Error('Tentativa não encontrada');
      }

      const tent = tentativa.rows[0];
      if (tent.status === 'finalizada') {
        throw new Error('Tentativa já foi finalizada');
      }

      // Buscar todas as respostas do aluno nesta tentativa
      const respostas = await client.query(
        `SELECT r.id, r.questao_id, r.resposta, q.resposta_correta, q.pontuacao, q.tipo
         FROM respostas_avaliacao r
         JOIN questoes q ON q.id = r.questao_id AND q.tenant_id = r.tenant_id
         WHERE r.tentativa_id = $1 AND r.tenant_id = $2`,
        [tentativa_id, tenant_id]
      );

      // Buscar total de questões da avaliação para calcular percentual
      const totalQuestoes = await client.query(
        `SELECT COUNT(*) AS total FROM avaliacao_questoes
         WHERE avaliacao_id = $1 AND tenant_id = $2`,
        [tent.avaliacao_id, tenant_id]
      );

      let notaFinal = 0;
      let totalPontos = 0;
      let pontosObtidos = 0;
      const detalhesCorrecao = [];

      for (const resp of respostas.rows) {
        const pontosQuestao = parseFloat(resp.pontuacao) || 0;
        totalPontos += pontosQuestao;
        let correto = false;
        let pontosGanhos = 0;

        if (tent.correcao_automatica) {
          // Correção automática para questões objetivas (usa gabarito — pode conter múltiplas respostas)
          const gabaritoArr = resp.gabarito
            ? (typeof resp.gabarito === 'string' ? JSON.parse(resp.gabarito) : resp.gabarito)
            : (resp.resposta_correta ? [resp.resposta_correta] : []);
          const respostaAluno = (resp.resposta || '').trim();

          if (resp.tipo === 'verdadeiro_falso') {
            const gabVal = gabaritoArr[0] !== undefined ? String(gabaritoArr[0]) : '';
            correto = respostaAluno.toLowerCase() === gabVal.toLowerCase();
          } else if (resp.tipo === 'multipla_escolha') {
            correto = gabaritoArr.some((g) => String(g || '').trim() === respostaAluno);
          } else if (resp.tipo === 'lacuna') {
            correto = gabaritoArr.some((g) => String(g || '').trim().toLowerCase() === respostaAluno.toLowerCase());
          } else {
            // Discursiva e associação: não corrigir automaticamente
            correto = null;
          }

          if (correto === true) {
            pontosGanhos = pontosQuestao;
            pontosObtidos += pontosGanhos;
          }
        }

        detalhesCorrecao.push({
          questao_id: resp.questao_id,
          resposta_aluno: resp.resposta,
          resposta_correta: tent.correcao_automatica ? resp.resposta_correta : null,
          correto: correto === null ? null : correto,
          pontos_ganhos: pontosGanhos,
          pontos_questao: pontosQuestao,
        });
      }

      // Calcular nota final (0 a 100)
      if (totalPontos > 0) {
        notaFinal = Math.round((pontosObtidos / totalPontos) * 100);
      }

      // Atualizar tentativa como finalizada
      const resultado = await client.query(
        `UPDATE tentativas_avaliacao
         SET status = 'finalizada',
             nota_final = $1,
             finished_at = NOW()
         WHERE id = $2 AND tenant_id = $3
         RETURNING id, status, nota_final, started_at, finished_at`,
        [notaFinal, tentativa_id, tenant_id]
      );

      // Registrar resultado no boletim escolar (via tabela de notas)
      if (tent.aluno_id && respostas.rows.length > 0 && notaFinal !== null && respostas.rows[0].disciplina_id) {
        const disciplinaId = respostas.rows[0].disciplina_id;
        const anoLetivo = new Date().getFullYear();
        await client.query(
          `INSERT INTO notas (tenant_id, aluno_id, disciplina_id, avaliacao_id, valor, periodo, ano_letivo)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [tenant_id, tent.aluno_id, disciplinaId, tent.avaliacao_id, notaFinal, 'prova', anoLetivo]
        );
      }

      await client.query('COMMIT');

      return {
        tentativa_id: resultado.rows[0].id,
        status: resultado.rows[0].status,
        nota_final: resultado.rows[0].nota_final,
        started_at: resultado.rows[0].started_at,
        finished_at: resultado.rows[0].finished_at,
        total_questoes: parseInt(totalQuestoes.rows[0].total),
        questoes_respondidas: respostas.rows.length,
        pontos_obtidos: pontosObtidos,
        pontos_totais: totalPontos,
        detalhes_correcao: detalhesCorrecao,
        correcao_automatica: tent.correcao_automatica,
      };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  /**
   * Buscar resultado de uma tentativa (nota final, detalhes).
   */
  static async buscarResultado(tenant_id, { tentativa_id, aluno_id }) {
    const res = await query(
      `SELECT ta.id, ta.avaliacao_id, ta.aluno_id, ta.status, ta.nota_final,
              ta.started_at, ta.finished_at,
              a.nome AS avaliacao_nome, a.tempo_minutos,
              COUNT(r.id) AS questoes_respondidas
       FROM tentativas_avaliacao ta
       JOIN avaliacoes a ON a.id = ta.avaliacao_id AND a.tenant_id = ta.tenant_id
       LEFT JOIN respostas_avaliacao r ON r.tentativa_id = ta.id AND r.tenant_id = ta.tenant_id
       WHERE ta.id = $1 AND ta.tenant_id = $2
       GROUP BY ta.id, ta.avaliacao_id, ta.aluno_id, ta.status, ta.nota_final,
                ta.started_at, ta.finished_at, a.nome, a.tempo_minutos`,
      [tentativa_id, tenant_id]
    );

    if (res.rows.length === 0) return null;

    const tentativa = res.rows[0];

    // Buscar detalhes das respostas se finalizada
    let respostasDetalhes = [];
    if (tentativa.status === 'finalizada') {
      const respRes = await query(
        `SELECT r.questao_id, r.resposta, r.respondido_em,
                q.enunciado, q.tipo, q.resposta_correta, q.pontuacao, q.dificuldade
         FROM respostas_avaliacao r
         JOIN questoes q ON q.id = r.questao_id AND q.tenant_id = r.tenant_id
         WHERE r.tentativa_id = $1 AND r.tenant_id = $2
         ORDER BY r.respondido_em ASC`,
        [tentativa_id, tenant_id]
      );
      respostasDetalhes = respRes.rows.map((r) => ({
        ...r,
        alternativas: r.alternativas ? (typeof r.alternativas === 'string' ? JSON.parse(r.alternativas) : r.alternativas) : [],
      }));
    }

    return {
      ...tentativa,
      respostas: respostasDetalhes,
    };
  }

  /**
   * Listar tentativas de um aluno em uma avaliação.
   */
  static async listarTentativasAluno(aluno_id, tenant_id, { avaliacao_id }) {
    let sql = `
      SELECT ta.id, ta.avaliacao_id, a.nome AS avaliacao_nome, ta.status,
             ta.nota_final, ta.started_at, ta.finished_at
      FROM tentativas_avaliacao ta
      JOIN avaliacoes a ON a.id = ta.avaliacao_id AND a.tenant_id = ta.tenant_id
      WHERE ta.aluno_id = $1 AND ta.tenant_id = $2
    `;
    const valores = [aluno_id, tenant_id];
    let idx = 3;

    if (avaliacao_id) {
      sql += ` AND ta.avaliacao_id = $${idx}`;
      valores.push(avaliacao_id);
      idx++;
    }

    sql += ` ORDER BY ta.started_at DESC`;

    const res = await query(sql, valores);
    return res.rows;
  }

  /**
   * Listar tentativas de uma avaliação para o professor (ver todos alunos).
   */
  static async listarTentativasAvaliacao(avaliacao_id, tenant_id, { status, aluno_id }) {
    let sql = `
      SELECT ta.id, ta.aluno_id, u.nome AS aluno_nome, ta.status,
             ta.nota_final, ta.started_at, ta.finished_at
      FROM tentativas_avaliacao ta
      JOIN usuarios u ON u.id = ta.aluno_id AND u.tenant_id = ta.tenant_id
      WHERE ta.avaliacao_id = $1 AND ta.tenant_id = $2
    `;
    const valores = [avaliacao_id, tenant_id];
    let idx = 3;

    if (status) {
      sql += ` AND ta.status = $${idx}`;
      valores.push(status);
      idx++;
    }

    if (aluno_id) {
      sql += ` AND ta.aluno_id = $${idx}`;
      valores.push(aluno_id);
      idx++;
    }

    sql += ` ORDER BY ta.started_at DESC`;

    const res = await query(sql, valores);
    return res.rows;
  }
}

module.exports = RespostaAvaliacaoService;
