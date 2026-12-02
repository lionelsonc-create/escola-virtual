const bcrypt = require('bcryptjs');
const { query, getClient } = require('../db/connection');

const SALT_ROUNDS = 12;

/**
 * Serviço Master — controle global de escolas e usuários.
 * Apenas usuários com perfil 'master' podem usar estes métodos.
 */
class MasterService {
  /**
   * Verifica se o usuário tem perfil master.
   */
  static async ehMaster(usuarioId) {
    const res = await query(
      `SELECT p.nome AS perfil FROM usuarios u
       JOIN usuario_perfis up ON up.usuario_id = u.id AND up.ativo = true
       JOIN perfis p ON p.id = up.perfil_id
       WHERE u.id = $1 AND u.ativo = true AND p.nome = 'master'
       LIMIT 1`,
      [usuarioId]
    );
    return res.rows.length > 0;
  }

  /**
   * Lista todas as escolas (tenants) do sistema.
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
   * Cria uma nova escola (tenant).
   */
  static async criarEscola({ nome, nome_fantasia, cnpj, email, telefone, endereco, cidade, uf, cep, plano }) {
    const client = await getClient();
    try {
      await client.query('BEGIN');

      if (cnpj) {
        const existente = await client.query(
          'SELECT id FROM escolas WHERE cnpj = $1',
          [cnpj]
        );
        if (existente.rows.length > 0) {
          throw new Error('CNPJ já cadastrado');
        }
      }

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

  /**
   * Lista usuários de uma escola específica.
   */
  static async listarUsuariosDaEscola(tenant_id) {
    const res = await query(
      `SELECT u.id, u.nome, u.email, u.telefone, u.foto_url, u.ativo, u.ultimo_acesso, u.criado_em,
              p.nome AS perfil
       FROM usuarios u
       LEFT JOIN usuario_perfis up ON up.usuario_id = u.id AND up.ativo = true
       LEFT JOIN perfis p ON p.id = up.perfil_id
       WHERE u.tenant_id = $1
       ORDER BY p.nome, u.nome`,
      [tenant_id]
    );
    return res.rows;
  }

  /**
   * Cria um usuário vinculado a uma escola específica.
   * Perfis permitidos: admin, coordenador, professor, aluno, responsavel, secretaria
   */
  static async criarUsuarioEmEscola(tenant_id, { nome, email, senha, perfil }) {
    const client = await getClient();
    try {
      await client.query('BEGIN');

      // Verificar se a escola existe e está ativa
      const escola = await client.query(
        'SELECT id, ativo FROM escolas WHERE id = $1',
        [tenant_id]
      );
      if (escola.rows.length === 0) {
        throw new Error('Escola não encontrada');
      }
      if (!escola.rows[0].ativo) {
        throw new Error('Esta escola está desativada');
      }

      // Verificar se o e-mail já existe nesta escola
      const emailExistente = await client.query(
        'SELECT id FROM usuarios WHERE email = $1 AND tenant_id = $2',
        [email, tenant_id]
      );
      if (emailExistente.rows.length > 0) {
        throw new Error('E-mail já cadastrado nesta escola');
      }

      // Verificar se o perfil existe
      const perfilRes = await client.query(
        'SELECT id FROM perfis WHERE nome = $1',
        [perfil]
      );
      if (perfilRes.rows.length === 0) {
        throw new Error(`Perfil '${perfil}' não encontrado`);
      }
      const perfilId = perfilRes.rows[0].id;

      // Criptografar senha
      const senhaHash = await bcrypt.hash(senha, SALT_ROUNDS);

      // Inserir usuário
      const usuarioRes = await client.query(
        `INSERT INTO usuarios (nome, email, senha_hash, tenant_id, ativo)
         VALUES ($1, $2, $3, $4, true)
         RETURNING id, nome, email, tenant_id, criado_em`,
        [nome, email, senhaHash, tenant_id]
      );
      const usuario = usuarioRes.rows[0];

      // Vincular usuário ao perfil
      await client.query(
        `INSERT INTO usuario_perfis (usuario_id, perfil_id, tenant_id, ativo)
         VALUES ($1, $2, $3, true)`,
        [usuario.id, perfilId, tenant_id]
      );

      await client.query('COMMIT');

      return {
        id: usuario.id,
        nome: usuario.nome,
        email: usuario.email,
        perfil,
        tenant_id: usuario.tenant_id,
      };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  /**
   * Desativa um usuário (soft delete).
   */
  static async desativarUsuario(usuarioId, tenant_id) {
    const res = await query(
      `UPDATE usuarios SET ativo = false
       WHERE id = $1 AND tenant_id = $2
       RETURNING id, nome, email, ativo`,
      [usuarioId, tenant_id]
    );
    return res.rows[0] || null;
  }
}

module.exports = MasterService;
