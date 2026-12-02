const { query, getClient } = require('../db/connection');

/**
 * Serviço de Escolas (Tenants) — regras de negócio para gerenciar escolas.
 * Cada escola é um tenant isolado no sistema.
 */
class EscolaService {
  /**
   * Lista todas as escolas (apenas para super admin / admin master).
   */
  static async listarEscolas() {
    const res = await query(
      `SELECT id, nome, nome_fantasia, cnpj, email, telefone, endereco,
              cidade, uf, cep, logo_url, plano, ativo, criado_em, atualizado_em
       FROM escolas
       ORDER BY nome`
    );
    return res.rows;
  }

  /**
   * Busca uma escola pelo ID.
   */
  static async buscarEscolaPorId(id) {
    const res = await query(
      `SELECT id, nome, nome_fantasia, cnpj, email, telefone, endereco,
              cidade, uf, cep, logo_url, plano, ativo, criado_em, atualizado_em
       FROM escolas
       WHERE id = $1`,
      [id]
    );
    return res.rows[0] || null;
  }

  /**
   * Cria uma nova escola.
   */
  static async criarEscola({ nome, nome_fantasia, cnpj, email, telefone, endereco, cidade, uf, cep, plano }) {
    const client = await getClient();
    try {
      await client.query('BEGIN');

      // Verificar CNPJ único (se informado)
      if (cnpj) {
        const existente = await client.query(
          'SELECT id FROM escolas WHERE cnpj = $1',
          [cnpj]
        );
        if (existente.rows.length > 0) {
          throw new Error('CNPJ já cadastrado');
        }
      }

      // Verificar email único
      const emailExistente = await client.query(
        'SELECT id FROM escolas WHERE email = $1',
        [email]
      );
      if (emailExistente.rows.length > 0) {
        throw new Error('E-mail já cadastrado');
      }

      const res = await client.query(
        `INSERT INTO escolas (nome, nome_fantasia, cnpj, email, telefone, endereco, cidade, uf, cep, plano, ativo)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, true)
         RETURNING id, nome, nome_fantasia, cnpj, email, telefone, endereco,
                   cidade, uf, cep, logo_url, plano, ativo, criado_em`,
        [
          nome, nome_fantasia || null, cnpj || null, email,
          telefone || null, endereco || null, cidade || null, uf || null,
          cep || null, plano || 'basico'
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
   * Atualiza uma escola existente.
   */
  static async atualizarEscola(id, dados) {
    const camposPermitidos = [
      'nome', 'nome_fantasia', 'cnpj', 'email', 'telefone',
      'endereco', 'cidade', 'uf', 'cep', 'logo_url', 'plano', 'ativo'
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

    valores.push(id);
    const sql = `
      UPDATE escolas
      SET ${campos.join(', ')}, atualizado_em = NOW()
      WHERE id = $${idx}
      RETURNING id, nome, nome_fantasia, cnpj, email, telefone, endereco,
                cidade, uf, cep, logo_url, plano, ativo, atualizado_em
    `;

    const res = await query(sql, valores);
    return res.rows[0] || null;
  }

  /**
   * Desativa uma escola (soft delete).
   */
  static async desativarEscola(id) {
    const res = await query(
      `UPDATE escolas SET ativo = false, atualizado_em = NOW()
       WHERE id = $1
       RETURNING id, nome, ativo`,
      [id]
    );
    return res.rows[0] || null;
  }
}

module.exports = EscolaService;
