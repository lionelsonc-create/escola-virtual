const bcrypt = require('bcryptjs');
const { query, getClient } = require('../db/connection');
const { gerarToken, verificarToken } = require('../middleware/auth');

const SALT_ROUNDS = 12;

/**
 * Serviço de autenticação — regras de negócio isoladas dos controllers.
 */
class AuthService {
  /**
   * Cadastra um novo usuário com um perfil específico em uma escola (tenant).
   * Multi-tenant: o usuário fica vinculado à escola informada.
   */
  static async cadastrarUsuario({ nome, email, senha, perfil, tenant_id }) {
    const client = await getClient();
    try {
      await client.query('BEGIN');

      // 1. Verificar se o e-mail já existe nesta escola (tenant)
      const emailExistente = await client.query(
        'SELECT id FROM usuarios WHERE email = $1 AND tenant_id = $2',
        [email, tenant_id]
      );
      if (emailExistente.rows.length > 0) {
        throw new Error('E-mail já cadastrado nesta escola');
      }

      // 2. Verificar se o perfil existe
      const perfilRes = await client.query(
        'SELECT id FROM perfis WHERE nome = $1',
        [perfil]
      );
      if (perfilRes.rows.length === 0) {
        throw new Error(`Perfil '${perfil}' não encontrado`);
      }
      const perfilId = perfilRes.rows[0].id;

      // 3. Criptografar senha
      const senhaHash = await bcrypt.hash(senha, SALT_ROUNDS);

      // 4. Inserir usuário
      const usuarioRes = await client.query(
        `INSERT INTO usuarios (nome, email, senha_hash, tenant_id, ativo)
         VALUES ($1, $2, $3, $4, true)
         RETURNING id, nome, email, tenant_id, criado_em`,
        [nome, email, senhaHash, tenant_id]
      );
      const usuario = usuarioRes.rows[0];

      // 5. Vincular usuário ao perfil (usuario_perfis)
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
   * Autentica usuário e retorna token JWT com tenant_id.
   * Para master: tenant_id é opcional (acesso global).
   */
  static async autenticarUsuario({ email, senha, tenant_id }) {
    let usuarioRes;

    if (tenant_id) {
      // Login normal vinculado a uma escola
      usuarioRes = await query(
        `SELECT u.id, u.nome, u.email, u.senha_hash, u.tenant_id, u.ativo
         FROM usuarios u
         WHERE u.email = $1 AND u.tenant_id = $2
         LIMIT 1`,
        [email, tenant_id]
      );
    } else {
      // Login master global (sem tenant_id)
      usuarioRes = await query(
        `SELECT u.id, u.nome, u.email, u.senha_hash, u.tenant_id, u.ativo
         FROM usuarios u
         WHERE u.email = $1
         LIMIT 1`,
        [email]
      );
    }

    if (usuarioRes.rows.length === 0) {
      throw new Error('E-mail ou senha inválidos');
    }

    const usuario = usuarioRes.rows[0];

    if (!usuario.ativo) {
      throw new Error('Usuário desativado. Procure a administração da escola.');
    }

    // 2. Verificar senha
    const senhaValida = await bcrypt.compare(senha, usuario.senha_hash);
    if (!senhaValida) {
      throw new Error('E-mail ou senha inválidos');
    }

    // 3. Buscar perfil ativo do usuário
    // Para master, não filtrar por tenant_id
    let perfilRes;
    if (usuario.tenant_id) {
      perfilRes = await query(
        `SELECT p.nome AS perfil
         FROM usuario_perfis up
         JOIN perfis p ON p.id = up.perfil_id
         WHERE up.usuario_id = $1 AND up.ativo = true AND up.tenant_id = $2
         LIMIT 1`,
        [usuario.id, usuario.tenant_id]
      );
    } else {
      perfilRes = await query(
        `SELECT p.nome AS perfil
         FROM usuario_perfis up
         JOIN perfis p ON p.id = up.perfil_id
         WHERE up.usuario_id = $1 AND up.ativo = true
         LIMIT 1`,
        [usuario.id]
      );
    }

    const perfil = perfilRes.rows.length > 0 ? perfilRes.rows[0].perfil : 'aluno';

    // 4. Gerar token com tenant_id (pode ser null para master)
    const token = gerarToken({
      id: usuario.id,
      tenant_id: usuario.tenant_id,
      perfil,
      email: usuario.email,
    });

    // 5. Atualizar último acesso
    await query(
      'UPDATE usuarios SET ultimo_acesso = NOW() WHERE id = $1',
      [usuario.id]
    );

    return {
      token,
      usuario: {
        id: usuario.id,
        nome: usuario.nome,
        email: usuario.email,
        perfil,
        tenant_id: usuario.tenant_id,
      },
    };
  }

  /**
   * Lista perfis disponíveis para cadastro (útil para o frontend).
   */
  static async listarPerfis() {
    const res = await query(
      'SELECT id, nome, descricao FROM perfis ORDER BY nome'
    );
    return res.rows;
  }

  /**
   * Verifica se um token é válido e retorna os dados do usuário.
   */
  static async verificarSessao(token) {
    const resultado = verificarToken(token);
    if (!resultado.valido) {
      throw new Error('Token inválido ou expirado');
    }

    const { payload } = resultado;

    // Buscar dados atualizados
    const usuarioRes = await query(
      `SELECT u.id, u.nome, u.email, u.tenant_id, u.ativo, p.nome AS perfil
       FROM usuarios u
       LEFT JOIN usuario_perfis up ON up.usuario_id = u.id AND up.ativo = true
       LEFT JOIN perfis p ON p.id = up.perfil_id
       WHERE u.id = $1 LIMIT 1`,
      [payload.sub]
    );

    if (usuarioRes.rows.length === 0) {
      throw new Error('Usuário não encontrado');
    }

    const usuario = usuarioRes.rows[0];
    if (!usuario.ativo) {
      throw new Error('Usuário desativado');
    }

    return {
      valido: true,
      usuario: {
        id: usuario.id,
        nome: usuario.nome,
        email: usuario.email,
        perfil: usuario.perfil || 'aluno',
        tenant_id: usuario.tenant_id,
      },
    };
  }

  /**
   * Busca escolas (tenants) disponíveis — útil para o cadastro escolher a escola.
   */
  static async listarEscolas() {
    const res = await query(
      'SELECT id, nome, nome_fantasia, email, ativo FROM escolas WHERE ativo = true ORDER BY nome'
    );
    return res.rows;
  }
}

module.exports = AuthService;
