const { query, getClient } = require('../db/connection');
const { v4: uuidv4 } = require('uuid');

/**
 * Serviço de Salas Virtuais — regras de negócio para gerenciar salas de aula virtuais.
 * Cada sala vincula: turma + disciplina + professor, dentro de um tenant (escola).
 * Isolamento multi-tenant: toda operação filtra por tenant_id.
 */
class SalaVirtualService {
  /**
   * Gera um código externo único para a sala (alunos usam isso para entrar).
   */
  static gerarCodigoExterno() {
    return `SALA-${uuidv4().slice(0, 8).toUpperCase()}`;
  }

  /**
   * Lista salas virtuais de um tenant, com opção de incluir dados relacionados.
   */
  static async listarSalas(tenant_id, { ativa, busca, disciplina_id, turma_id, professor_id }) {
    let sql = `
      SELECT s.id, s.nome, s.codigo_externo, s.descricao, s.capa_url, s.ativa, s.criado_em,
             s.turma_id, t.nome AS turma_nome,
             s.disciplina_id, d.nome AS disciplina_nome,
             s.professor_id, p.nome AS professor_nome
      FROM salas_virtuais s
      LEFT JOIN turmas t ON t.id = s.turma_id AND t.tenant_id = s.tenant_id
      LEFT JOIN disciplinas d ON d.id = s.disciplina_id AND d.tenant_id = s.tenant_id
      LEFT JOIN usuarios p ON p.id = s.professor_id AND p.tenant_id = s.tenant_id
      WHERE s.tenant_id = $1
    `;
    const valores = [tenant_id];
    let idx = 2;

    if (ativa !== undefined) {
      sql += ` AND s.ativa = $${idx}`;
      valores.push(ativa === 'true');
      idx++;
    }

    if (disciplina_id) {
      sql += ` AND s.disciplina_id = $${idx}`;
      valores.push(disciplina_id);
      idx++;
    }

    if (turma_id) {
      sql += ` AND s.turma_id = $${idx}`;
      valores.push(turma_id);
      idx++;
    }

    if (professor_id) {
      sql += ` AND s.professor_id = $${idx}`;
      valores.push(professor_id);
      idx++;
    }

    if (busca) {
      sql += ` AND (s.nome ILIKE $${idx} OR s.codigo_externo ILIKE $${idx})`;
      valores.push(`%${busca}%`);
      idx++;
    }

    sql += ` ORDER BY s.nome`;

    const res = await query(sql, valores);
    return res.rows;
  }

  /**
   * Busca uma sala pelo ID dentro de um tenant.
   */
  static async buscarSalaPorId(id, tenant_id) {
    const res = await query(
      `SELECT s.id, s.nome, s.codigo_externo, s.descricao, s.capa_url, s.ativa, s.criado_em,
              s.turma_id, t.nome AS turma_nome,
              s.disciplina_id, d.nome AS disciplina_nome,
              s.professor_id, p.nome AS professor_nome
       FROM salas_virtuais s
       LEFT JOIN turmas t ON t.id = s.turma_id AND t.tenant_id = s.tenant_id
       LEFT JOIN disciplinas d ON d.id = s.disciplina_id AND d.tenant_id = s.tenant_id
       LEFT JOIN usuarios p ON p.id = s.professor_id AND p.tenant_id = s.tenant_id
       WHERE s.id = $1 AND s.tenant_id = $2`,
      [id, tenant_id]
    );
    return res.rows[0] || null;
  }

  /**
   * Busca uma sala pelo código externo (para alunos entrarem).
   * Não filtra por tenant_id porque o código é único globalmente,
   * mas retorna o tenant_id para verificação posterior.
   */
  static async buscarSalaPorCodigo(codigo_externo) {
    const res = await query(
      `SELECT s.id, s.nome, s.codigo_externo, s.descricao, s.ativa, s.tenant_id,
              s.turma_id, t.nome AS turma_nome,
              s.disciplina_id, d.nome AS disciplina_nome,
              s.professor_id, p.nome AS professor_nome
       FROM salas_virtuais s
       LEFT JOIN turmas t ON t.id = s.turma_id
       LEFT JOIN disciplinas d ON d.id = s.disciplina_id
       LEFT JOIN usuarios p ON p.id = s.professor_id
       WHERE s.codigo_externo = $1`,
      [codigo_externo]
    );
    return res.rows[0] || null;
  }

  /**
   * Cria uma nova sala virtual.
   * Valida que turma, disciplina e professor pertencem ao mesmo tenant.
   */
  static async criarSala(tenant_id, { nome, turma_id, disciplina_id, professor_id, descricao, capa_url }) {
    const client = await getClient();
    try {
      await client.query('BEGIN');

      // Validar turma (se informada) pertence ao tenant
      if (turma_id) {
        const turma = await client.query(
          'SELECT id FROM turmas WHERE id = $1 AND tenant_id = $2',
          [turma_id, tenant_id]
        );
        if (turma.rows.length === 0) {
          throw new Error('Turma não encontrada nesta escola');
        }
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

      // Validar professor (se informado) pertence ao tenant e tem perfil professor
      if (professor_id) {
        const professor = await client.query(
          `SELECT u.id FROM usuarios u
           JOIN usuario_perfis up ON up.usuario_id = u.id AND up.ativo = true
           JOIN perfis p ON p.id = up.perfil_id
           WHERE u.id = $1 AND u.tenant_id = $2 AND p.nome = 'professor'`,
          [professor_id, tenant_id]
        );
        if (professor.rows.length === 0) {
          throw new Error('Professor não encontrado nesta escola');
        }
      }

      // Gerar código externo único
      let codigo_externo;
      let tentativa = 0;
      do {
        codigo_externo = this.gerarCodigoExterno();
        tentativa++;
        const existente = await client.query(
          'SELECT id FROM salas_virtuais WHERE codigo_externo = $1',
          [codigo_externo]
        );
        if (existente.rows.length === 0) break;
        if (tentativa > 10) throw new Error('Não foi possível gerar código único para a sala');
      } while (true);

      const res = await client.query(
        `INSERT INTO salas_virtuais (tenant_id, nome, codigo_externo, turma_id, disciplina_id, professor_id, descricao, capa_url, ativa)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, true)
         RETURNING id, nome, codigo_externo, turma_id, disciplina_id, professor_id, descricao, capa_url, ativa, criado_em`,
        [
          tenant_id, nome, codigo_externo,
          turma_id || null, disciplina_id || null, professor_id || null,
          descricao || null, capa_url || null,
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
   * Atualiza uma sala existente (dentro do mesmo tenant).
   */
  static async atualizarSala(id, tenant_id, dados) {
    const camposPermitidos = ['nome', 'descricao', 'capa_url', 'ativa', 'turma_id', 'disciplina_id', 'professor_id'];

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

    // Se estiver atualizando relacionamentos, validar que pertencem ao tenant
    if (dados.turma_id !== undefined) {
      const turma = await query('SELECT id FROM turmas WHERE id = $1 AND tenant_id = $2', [dados.turma_id, tenant_id]);
      if (turma.rows.length === 0) throw new Error('Turma não encontrada nesta escola');
    }
    if (dados.disciplina_id !== undefined) {
      const disciplina = await query('SELECT id FROM disciplinas WHERE id = $1 AND tenant_id = $2', [dados.disciplina_id, tenant_id]);
      if (disciplina.rows.length === 0) throw new Error('Disciplina não encontrada nesta escola');
    }
    if (dados.professor_id !== undefined) {
      const professor = await query(
        `SELECT u.id FROM usuarios u
         JOIN usuario_perfis up ON up.usuario_id = u.id AND up.ativo = true
         JOIN perfis p ON p.id = up.perfil_id
         WHERE u.id = $1 AND u.tenant_id = $2 AND p.nome = 'professor'`,
        [dados.professor_id, tenant_id]
      );
      if (professor.rows.length === 0) throw new Error('Professor não encontrado nesta escola');
    }

    valores.push(id, tenant_id);
    const sql = `
      UPDATE salas_virtuais
      SET ${campos.join(', ')}
      WHERE id = $${idx} AND tenant_id = $${idx + 1}
      RETURNING id, nome, codigo_externo, turma_id, disciplina_id, professor_id, descricao, capa_url, ativa
    `;

    const res = await query(sql, valores);
    return res.rows[0] || null;
  }

  /**
   * Desativa uma sala (soft delete) dentro do tenant.
   */
  static async desativarSala(id, tenant_id) {
    const res = await query(
      `UPDATE salas_virtuais SET ativa = false
       WHERE id = $1 AND tenant_id = $2
       RETURNING id, nome, ativa`,
      [id, tenant_id]
    );
    return res.rows[0] || null;
  }

  /**
   * Conta quantos alunos estão vinculados a uma sala.
   */
  static async contarAlunos(sala_id, tenant_id) {
    const res = await query(
      `SELECT COUNT(*) AS total FROM sala_alunos
       WHERE sala_id = $1 AND tenant_id = $2`,
      [sala_id, tenant_id]
    );
    return parseInt(res.rows[0].total, 10);
  }
}

module.exports = SalaVirtualService;
