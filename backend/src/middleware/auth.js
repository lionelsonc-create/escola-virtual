const jwt = require('jsonwebtoken');
const { query } = require('../db/connection');

const JWT_SECRET = process.env.JWT_SECRET || 'escola-virtual-secret-change-in-production';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '8h';

/**
 * Gera um access token JWT contendo:
 *  - sub: id do usuário
 *  - tenant_id: id da escola (tenant) — CRÍTICO para isolamento multi-tenant
 *  - role: nome do perfil (admin, professor, aluno, responsavel, etc.)
 *  - email: e-mail do usuário
 */
function gerarToken(usuario) {
  return jwt.sign(
    {
      sub: usuario.id,
      tenant_id: usuario.tenant_id,
      role: usuario.perfil || 'aluno',
      email: usuario.email,
    },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN, issuer: 'escola-virtual' }
  );
}

/**
 * Verifica e decodifica o token JWT.
 * Retorna { valido: true, payload } ou { valido: false, erro }
 */
function verificarToken(token) {
  try {
    const payload = jwt.verify(token, JWT_SECRET, { issuer: 'escola-virtual' });
    return { valido: true, payload };
  } catch (err) {
    return { valido: false, erro: err.message };
  }
}

/**
 * Middleware de autenticação.
 * Extrai o Bearer token do header Authorization, verifica e anexa req.usuario.
 */
async function autenticar(req, res, next) {
  try {
    const authHeader = req.headers['authorization'];
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ erro: 'Token não fornecido' });
    }

    const token = authHeader.split(' ')[1];
    const resultado = verificarToken(token);
    if (!resultado.valido) {
      return res.status(401).json({ erro: 'Token inválido ou expirado' });
    }

    const { payload } = resultado;

    // Busca dados atualizados do usuário para garantir tenant_id atual
    const resUsuario = await query(
      `SELECT u.id, u.nome, u.email, u.tenant_id, u.ativo, p.nome AS perfil
       FROM usuarios u
       LEFT JOIN usuario_perfis up ON up.usuario_id = u.id AND up.ativo = true
       LEFT JOIN perfis p ON p.id = up.perfil_id
       WHERE u.id = $1 AND u.ativo = true
       LIMIT 1`,
      [payload.sub]
    );

    if (resUsuario.rows.length === 0) {
      return res.status(401).json({ erro: 'Usuário não encontrado ou inativo' });
    }

    const usuario = resUsuario.rows[0];
    req.usuario = {
      id: usuario.id,
      nome: usuario.nome,
      email: usuario.email,
      tenant_id: usuario.tenant_id,
      perfil: usuario.perfil || 'aluno',
    };

    // Injeta tenant_id no req para uso em controllers e queries
    req.tenant_id = usuario.tenant_id;

    next();
  } catch (err) {
    console.error('Erro no middleware de autenticação:', err);
    res.status(500).json({ erro: 'Erro interno de autenticação' });
  }
}

/**
 * Middleware de autorização por perfil.
 * Exemplo: autorizar(['admin', 'coordenador'])
 */
function autorizar(perfisPermitidos = []) {
  return (req, res, next) => {
    if (!req.usuario) {
      return res.status(401).json({ erro: 'Usuário não autenticado' });
    }

    if (!perfisPermitidos.includes(req.usuario.perfil)) {
      return res.status(403).json({ erro: 'Acesso negado: perfil não autorizado' });
    }

    next();
  };
}

/**
 * Middleware de isolamento multi-tenant.
 * Garante que todas as operações usem o tenant_id do usuário logado.
 * Usuários com perfil 'master' têm acesso global (tenant_id pode ser null).
 */
function isolarTenant(req, res, next) {
  // Master tem acesso global a todos os tenants
  if (req.usuario && req.usuario.perfil === 'master') {
    req.filtroTenant = (objeto) => ({
      ...objeto,
      tenant_id: objeto.tenant_id || null, // master pode especificar ou não
    });
    return next();
  }

  if (!req.tenant_id) {
    return res.status(403).json({ erro: 'Tenant não identificado' });
  }

  // Anexa um helper no req para os controllers usarem facilmente
  req.filtroTenant = (objeto) => ({
    ...objeto,
    tenant_id: req.tenant_id,
  });

  next();
}

module.exports = {
  gerarToken,
  verificarToken,
  autenticar,
  autorizar,
  isolarTenant,
  JWT_SECRET,
};
