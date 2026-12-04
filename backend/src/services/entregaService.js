const { query, getClient } = require('../db/connection');

/**
 * Serviço de Entregas — alunos entregam atividades e professores corrigem.
 * Status: pendente, entregue, atrasada, corrigida.
 * Isolamento multi-tenant: toda operação filtra por tenant_id.
 */
class EntregaService {
  /**
   * Lista entregas de uma atividade com filtros opcionais.
   */
  static async listarEntregas(atividade_id, tenant_id, { status, aluno_id }) {
    let sql = `
      SELECT e.id, e.atividade_id, e.aluno_id, u.nome AS aluno_nome,
             e.arquivo_url, e.resposta_texto, e.data_entrega, e.status,
             e.nota, e.feedback, e.corrigido_por, p.nome AS corrigido_por_nome,
             e.corrigido_em
      FROM entregas e
      JOIN usuarios u ON u.id = e.aluno_id AND u.tenant_id = e.tenant_id
      LEFT JOIN usuarios p ON p.id = e.corrigido_por AND p.tenant_id = e.tenant_id
      WHERE e.atividade_id = $1 AND e.tenant_id = $2
    `;
    const valores = [atividade_id, tenant_id];
    let idx = 3;

    if (status) {
      sql += ` AND e.status = $${idx}`;
      valores.push(status);
      idx++;
    }

    if (aluno_id) {
      sql += ` AND e.aluno_id = $${idx}`;
      valores.push(aluno_id);
      idx++;
    }

    sql += ` ORDER BY e.data_entrega DESC`;

    const res = await query(sql, valores);
    return res.rows;
  }

  /**
   * Busca uma entrega pelo ID dentro de um tenant.
   */
  static async buscarEntregaPorId(id, tenant_id) {
    const res = await query(
      `SELECT e.id, e.atividade_id, e.aluno_id, u.nome AS aluno_nome,
              e.arquivo_url, e.resposta_texto, e.data_entrega, e.status,
              e.nota, e.feedback, e.corrigido_por, p.nome AS corrigido_por_nome,
              e.corrigido_em
       FROM entregas e
       JOIN usuarios u ON u.id = e.aluno_id AND u.tenant_id = e.tenant_id
       LEFT JOIN usuarios p ON p.id = e.corrigido_por AND p.tenant_id = e.tenant_id
       WHERE e.id = $1 AND e.tenant_id = $2`,
      [id, tenant_id]
    );
    return res.rows[0] || null;
  }

  /**
   * Busca entrega de um aluno específico para uma atividade.
   */
  static async buscarEntregaPorAlunoEAtividade(aluno_id, atividade_id, tenant_id) {
    const res = await query(
      `SELECT id, atividade_id, aluno_id, arquivo_url, resposta_texto,
              data_entrega, status, nota, feedback, corrigido_por, corrigido_em
       FROM entregas
       WHERE aluno_id = $1 AND atividade_id = $2 AND tenant_id = $3`,
      [aluno_id, atividade_id, tenant_id]
    );
    return res.rows[0] || null;
  }

  /**
   * Cria ou atualiza uma entrega de aluno.
   * Se já existe entrega para este aluno nesta atividade, atualiza.
   */
  static async criarOuAtualizarEntrega(tenant_id, { atividade_id, aluno_id, arquivo_url, resposta_texto }) {
    const client = await getClient();
    try {
      await client.query('BEGIN');

      // Validar atividade pertence ao tenant
      const atividade = await client.query(
        'SELECT id, prazo_entrega FROM atividades WHERE id = $1 AND tenant_id = $2',
        [atividade_id, tenant_id]
      );
      if (atividade.rows.length === 0) {
        throw new Error('Atividade não encontrada nesta escola');
      }

      const prazo = atividade.rows[0].prazo_entrega;
      const agora = new Date();
      let status = 'entregue';

      // Se passou do prazo e ainda não foi entregue, marca como atrasada
      if (prazo && agora > new Date(prazo)) {
        status = 'atrasada';
      }

      // Verificar se já existe entrega
      const existente = await client.query(
        'SELECT id FROM entregas WHERE atividade_id = $1 AND aluno_id = $2 AND tenant_id = $3',
        [atividade_id, aluno_id, tenant_id]
      );

      let resultado;
      if (existente.rows.length > 0) {
        // Atualizar entrega existente
        resultado = await client.query(
          `UPDATE entregas
           SET arquivo_url = $1, resposta_texto = $2, data_entrega = NOW(), status = $3
           WHERE atividade_id = $4 AND aluno_id = $5 AND tenant_id = $6
           RETURNING id, atividade_id, aluno_id, arquivo_url, resposta_texto,
                     data_entrega, status, nota, feedback`,
          [arquivo_url || null, resposta_texto || null, status, atividade_id, aluno_id, tenant_id]
        );
      } else {
        // Criar nova entrega
        resultado = await client.query(
          `INSERT INTO entregas (tenant_id, atividade_id, aluno_id, arquivo_url, resposta_texto, status)
           VALUES ($1, $2, $3, $4, $5, $6)
           RETURNING id, atividade_id, aluno_id, arquivo_url, resposta_texto,
                     data_entrega, status, nota, feedback`,
          [tenant_id, atividade_id, aluno_id, arquivo_url || null, resposta_texto || null, status]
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
   * Corrigir entrega — professor atribui nota e feedback.
   */
  static async corrigirEntrega(id, tenant_id, { nota, feedback, corrigido_por }) {
    const client = await getClient();
    try {
      await client.query('BEGIN');

      // Validar entrega pertence ao tenant
      const entrega = await client.query(
        'SELECT id, aluno_id FROM entregas WHERE id = $1 AND tenant_id = $2',
        [id, tenant_id]
      );
      if (entrega.rows.length === 0) {
        throw new Error('Entrega não encontrada');
      }

      // Validar que o corrigidor tem permissão (professor, admin, coordenador, secretaria)
      if (corrigido_por) {
        const perfil = await client.query(
          `SELECT p.nome AS perfil FROM usuarios u
           JOIN usuario_perfis up ON up.usuario_id = u.id AND up.ativo = true
           JOIN perfis p ON p.id = up.perfil_id
           WHERE u.id = $1 AND u.tenant_id = $2
           AND p.nome IN ('professor', 'admin', 'coordenador', 'secretaria')`,
          [corrigido_por, tenant_id]
        );
        if (perfil.rows.length === 0) {
          throw new Error('Usuário não tem permissão para corrigir');
        }
      }

      const res = await client.query(
        `UPDATE entregas
         SET nota = $1, feedback = $2, corrigido_por = $3, corrigido_em = NOW(),
             status = 'corrigida'
         WHERE id = $4 AND tenant_id = $5
         RETURNING id, nota, feedback, corrigido_por, corrigido_em, status`,
        [nota, feedback || null, corrigido_por || null, id, tenant_id]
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
   * Lista entregas pendentes de correção para um professor.
   */
  static async listarPendentesCorrecao(tenant_id, professor_id) {
    const res = await query(
      `SELECT e.id, e.atividade_id, a.titulo AS atividade_nome, e.aluno_id,
              u.nome AS aluno_nome, e.data_entrega, e.status
       FROM entregas e
       JOIN atividades a ON a.id = e.atividade_id AND a.tenant_id = e.tenant_id
       JOIN usuarios u ON u.id = e.aluno_id AND u.tenant_id = e.tenant_id
       WHERE e.tenant_id = $1
         AND e.status IN ('entregue', 'atrasada')
         AND EXISTS (
           SELECT 1 FROM salas_virtuais s
           WHERE s.id = a.sala_id AND s.professor_id = $2 AND s.tenant_id = e.tenant_id
         )
       ORDER BY e.data_entrega ASC`,
      [tenant_id, professor_id]
    );
    return res.rows;
  }

  /**
   * Lista entregas de um aluno específico em todas as atividades.
   */
  static async listarEntregasAluno(aluno_id, tenant_id, { status }) {
    let sql = `
      SELECT e.id, e.atividade_id, a.titulo AS atividade_nome, a.sala_id,
             s.nome AS sala_nome, e.status, e.nota, e.feedback,
             e.data_entrega, e.corrigido_em
      FROM entregas e
      JOIN atividades a ON a.id = e.atividade_id AND a.tenant_id = e.tenant_id
      JOIN salas_virtuais s ON s.id = a.sala_id AND s.tenant_id = e.tenant_id
      WHERE e.aluno_id = $1 AND e.tenant_id = $2
    `;
    const valores = [aluno_id, tenant_id];
    let idx = 3;

    if (status) {
      sql += ` AND e.status = $${idx}`;
      valores.push(status);
      idx++;
    }

    sql += ` ORDER BY e.data_entrega DESC`;

    const res = await query(sql, valores);
    return res.rows;
  }
}

module.exports = EntregaService;
