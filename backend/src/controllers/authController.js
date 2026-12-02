const AuthService = require('../services/authService');

/**
 * Controller de Autenticação — recebe requisições HTTP e delega ao AuthService.
 * Todas as respostas seguem o padrão { sucesso, dados, erro, mensagem }.
 */
class AuthController {
  /**
   * POST /auth/cadastrar
   * Cadastra um novo usuário vinculado a uma escola (tenant).
   * Corpo: { nome, email, senha, perfil, tenant_id }
   */
  static async cadastrar(req, res) {
    try {
      const { nome, email, senha, perfil, tenant_id } = req.body;

      // Validação básica
      if (!nome || !email || !senha || !perfil || !tenant_id) {
        return res.status(400).json({
          sucesso: false,
          erro: 'Campos obrigatórios: nome, email, senha, perfil, tenant_id',
        });
      }

      if (senha.length < 6) {
        return res.status(400).json({
          sucesso: false,
          erro: 'A senha deve ter pelo menos 6 caracteres',
        });
      }

      const usuario = await AuthService.cadastrarUsuario({
        nome,
        email,
        senha,
        perfil,
        tenant_id,
      });

      return res.status(201).json({
        sucesso: true,
        mensagem: 'Usuário cadastrado com sucesso',
        dados: {
          usuario: {
            id: usuario.id,
            nome: usuario.nome,
            email: usuario.email,
            perfil: usuario.perfil,
            tenant_id: usuario.tenant_id,
          },
        },
      });
    } catch (err) {
      console.error('Erro ao cadastrar usuário:', err.message);

      // Erros de regra de negócio
      if (
        err.message.includes('já cadastrado') ||
        err.message.includes('não encontrado') ||
        err.message.includes('inválido')
      ) {
        return res.status(400).json({
          sucesso: false,
          erro: err.message,
        });
      }

      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao cadastrar usuário',
      });
    }
  }

  /**
   * POST /auth/login
   * Autentica usuário e retorna JWT com tenant_id.
   * Para master: tenant_id é opcional (acesso global).
   * Corpo: { email, senha, tenant_id? }
   */
  static async login(req, res) {
    try {
      const { email, senha, tenant_id } = req.body;

      if (!email || !senha) {
        return res.status(400).json({
          sucesso: false,
          erro: 'Campos obrigatórios: email, senha',
        });
      }

      const resultado = await AuthService.autenticarUsuario({
        email,
        senha,
        tenant_id, // opcional para master
      });

      return res.json({
        sucesso: true,
        mensagem: 'Login realizado com sucesso',
        dados: resultado,
      });
    } catch (err) {
      console.error('Erro no login:', err.message);

      return res.status(401).json({
        sucesso: false,
        erro: err.message || 'E-mail ou senha inválidos',
      });
    }
  }

  /**
   * GET /auth/perfil
   * Retorna os dados do usuário logado (usando o token do header).
   * Requer autenticação.
   */
  static async perfil(req, res) {
    try {
      if (!req.usuario) {
        return res.status(401).json({
          sucesso: false,
          erro: 'Usuário não autenticado',
        });
      }

      return res.json({
        sucesso: true,
        dados: {
          usuario: req.usuario,
          escola: {
            tenant_id: req.tenant_id,
          },
        },
      });
    } catch (err) {
      console.error('Erro ao obter perfil:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao obter perfil',
      });
    }
  }

  /**
   * POST /auth/verificar
   * Verifica se um token é válido e retorna os dados da sessão.
   * Corpo: { token } ou header Authorization: Bearer <token>
   */
  static async verificar(req, res) {
    try {
      const token =
        req.body.token ||
        (req.headers.authorization && req.headers.authorization.split(' ')[1]);

      if (!token) {
        return res.status(400).json({
          sucesso: false,
          erro: 'Token não fornecido',
        });
      }

      const sessao = await AuthService.verificarSessao(token);

      return res.json({
        sucesso: true,
        dados: sessao,
      });
    } catch (err) {
      return res.status(401).json({
        sucesso: false,
        erro: err.message || 'Token inválido',
      });
    }
  }

  /**
   * GET /auth/perfis
   * Lista perfis disponíveis para cadastro.
   */
  static async listarPerfis(req, res) {
    try {
      const perfis = await AuthService.listarPerfis();
      return res.json({
        sucesso: true,
        dados: perfis,
      });
    } catch (err) {
      console.error('Erro ao listar perfis:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao listar perfis',
      });
    }
  }

  /**
   * GET /auth/escolas
   * Lista escolas disponíveis (para o usuário escolher o tenant ao se cadastrar).
   */
  static async listarEscolas(req, res) {
    try {
      const escolas = await AuthService.listarEscolas();
      return res.json({
        sucesso: true,
        dados: escolas,
      });
    } catch (err) {
      console.error('Erro ao listar escolas:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao listar escolas',
      });
    }
  }
}

module.exports = AuthController;
