const { query, getClient } = require('../db/connection');

/**
 * Serviço de Aulas — conteúdo didático dentro de um módulo.
 * Suporta tipos: texto, video, pdf, apresentacao, link.
 * Isolamento multi-tenant: toda operação filtra por tenant_id.
 */
class AulaService {
  /**
   * Lista aulas de um módulo, ordenadas por ordem de exibição.
   */
  static async listarAulas(modulo_id, tenant_id, { publicado, busca }) {
    let sql = `
      SELECT id, nome, descricao, tipo, conteudo, video_url, arquivo_url,
             ordem, publicado, criado_em
      FROM aulas
      WHERE modulo_id = $1 AND tenant_id = $2
    `;
    const valores = [modulo_id, tenant_id];
    let idx = 3;

    if (publicado !== undefined) {
      sql += ` AND publicado = $${idx}`;
      valores.push(publicado === 'true');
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
   * Busca uma aula pelo ID dentro de um tenant.
   */
  static async buscarAulaPorId(id, tenant_id) {
    const res = await query(
      `SELECT id, modulo_id, nome, descricao, tipo, conteudo, video_url,
              arquivo_url, ordem, publicado, criado_em
       FROM aulas
       WHERE id = $1 AND tenant_id = $2`,
      [id, tenant_id]
    );
    return res.rows[0] || null;
  }

  /**
   * Cria uma nova aula vinculada a um módulo.
   * Valida que o módulo pertence ao tenant.
   */
  static async criarAula(tenant_id, { modulo_id, nome, descricao, tipo, conteudo, video_url, arquivo_url, ordem }) {
    const client = await getClient();
    try {
      await client.query('BEGIN');

      // Validar módulo pertence ao tenant
      const modulo = await client.query(
        'SELECT id FROM modulos WHERE id = $1 AND tenant_id = $2',
        [modulo_id, tenant_id]
      );
      if (modulo.rows.length === 0) {
        throw new Error('Módulo não encontrado nesta escola');
      }

      // Se ordem não informada, usar próximo número disponível
      let ordemFinal = ordem;
      if (!ordemFinal) {
        const maxOrdem = await client.query(
          'SELECT COALESCE(MAX(ordem), 0) AS max FROM aulas WHERE modulo_id = $1 AND tenant_id = $2',
          [modulo_id, tenant_id]
        );
        ordemFinal = maxOrdem.rows[0].max + 1;
      }

      const res = await client.query(
        `INSERT INTO aulas (tenant_id, modulo_id, nome, descricao, tipo, conteudo, video_url, arquivo_url, ordem, publicado)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, false)
         RETURNING id, modulo_id, nome, descricao, tipo, conteudo, video_url, arquivo_url, ordem, publicado, criado_em`,
        [
          tenant_id, modulo_id, nome, descricao || null, tipo || 'texto',
          conteudo || null, video_url || null, arquivo_url || null, ordemFinal,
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
   * Atualiza uma aula existente (dentro do mesmo tenant).
   */
  static async atualizarAula(id, tenant_id, dados) {
    const camposPermitidos = [
      'nome', 'descricao', 'tipo', 'conteudo', 'video_url', 'arquivo_url', 'ordem', 'publicado'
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
      UPDATE aulas
      SET ${campos.join(', ')}
      WHERE id = $${idx} AND tenant_id = $${idx + 1}
      RETURNING id, nome, descricao, tipo, conteudo, video_url, arquivo_url, ordem, publicado
    `;

    const res = await query(sql, valores);
    return res.rows[0] || null;
  }

  /**
   * Desativa (não publica) uma aula dentro do tenant.
   */
  static async desativarAula(id, tenant_id) {
    const res = await query(
      `UPDATE aulas SET publicado = false
       WHERE id = $1 AND tenant_id = $2
       RETURNING id, nome, publicado`,
      [id, tenant_id]
    );
    return res.rows[0] || null;
  }

  /**
   * Publica uma aula (torna visível para alunos).
   */
  static async publicarAula(id, tenant_id) {
    const res = await query(
      `UPDATE aulas SET publicado = true
       WHERE id = $1 AND tenant_id = $2
       RETURNING id, nome, publicado`,
      [id, tenant_id]
    );
    return res.rows[0] || null;
  }

  /**
   * Conta quantos exercícios estão vinculados a uma aula.
   */
  static async contarExercicios(aula_id, tenant_id) {
    const res = await query(
      `SELECT COUNT(*) AS total FROM exercicios_interativos
       WHERE aula_id = $1 AND tenant_id = $2`,
      [aula_id, tenant_id]
    );
    return parseInt(res.rows[0].total, 10);
  }
}

module.exports = AulaService;
