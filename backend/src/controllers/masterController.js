const MasterService = require('../services/masterService');

/**
 * Controller Master — rotas exclusivas para desenvolvedor/master.
 * Permite gerenciar todas as escolas e usuários do sistema.
 */
class MasterController {
  /**
   * GET /master/escolas
   * Lista todas as escolas do sistema.
   */
  static async listarEscolas(req, res) {
    try {
      const escolas = await MasterService.listarEscolas();
      return res.json({
        sucesso: true,
        dados: escolas,
        total: escolas.length,
      });
    } catch (err) {
      console.error('Erro ao listar escolas (master):', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao listar escolas',
      });
    }
  }

  /**
   * GET /master/escolas/:id
   * Busca uma escola pelo ID.
   */
  static async buscarEscola(req, res) {
    try {
      const { id } = req.params;
      const escola = await MasterService.buscarEscolaPorId(id);

      if (!escola) {
        return res.status(404).json({
          sucesso: false,
          erro: 'Escola não encontrada',
        });
      }

      return res.json({
        sucesso: true,
        dados: escola,
      });
    } catch (err) {
      console.error('Erro ao buscar escola (master):', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao buscar escola',
      });
    }
  }

  /**
   * POST /master/escolas
   * Cria uma nova escola.
   * Corpo: { nome, nome_fantasia, cnpj, email, telefone, endereco, cidade, uf, cep, plano }
   */
  static async criarEscola(req, res) {
    try {
      const {
        nome, nome_fantasia, cnpj, email, telefone,
        endereco, cidade, uf, cep, plano,
      } = req.body;

      if (!nome || !email) {
        return res.status(400).json({
          sucesso: false,
          erro: 'Campos obrigatórios: nome, email',
        });
      }

      const escola = await MasterService.criarEscola({
        nome, nome_fantasia, cnpj, email, telefone,
        endereco, cidade, uf, cep, plano,
      });

      return res.status(201).json({
        sucesso: true,
        mensagem: 'Escola criada com sucesso',
        dados: escola,
      });
    } catch (err) {
      console.error('Erro ao criar escola (master):', err.message);

      if (
        err.message.includes('já cadastrado') ||
        err.message.includes('obrigatório')
      ) {
        return res.status(400).json({
          sucesso: false,
          erro: err.message,
        });
      }

      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao criar escola',
      });
    }
  }

  /**
   * DELETE /master/escolas/:id
   * Desativa uma escola.
   */
  static async desativarEscola(req, res) {
    try {
      const { id } = req.params;
      const escola = await MasterService.desativarEscola(id);

      if (!escola) {
        return res.status(404).json({
          sucesso: false,
          erro: 'Escola não encontrada',
        });
      }

      return res.json({
        sucesso: true,
        mensagem: 'Escola desativada com sucesso',
        dados: escola,
      });
    } catch (err) {
      console.error('Erro ao desativar escola (master):', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao desativar escola',
      });
    }
  }

  /**
   * GET /master/escolas/:escolaId/usuarios
   * Lista usuários de uma escola específica.
   */
  static async listarUsuariosDaEscola(req, res) {
    try {
      const { escolaId } = req.params;
      const usuarios = await MasterService.listarUsuariosDaEscola(escolaId);
      return res.json({
        sucesso: true,
        dados: usuarios,
        total: usuarios.length,
        escola_id: escolaId,
      });
    } catch (err) {
      console.error('Erro ao listar usuários da escola (master):', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao listar usuários',
      });
    }
  }

  /**
   * POST /master/escolas/:escolaId/usuarios
   * Cria um usuário em uma escola específica.
   * Corpo: { nome, email, senha, perfil }
   * Perfis: admin, coordenador, professor, aluno, responsavel, secretaria
   */
  static async criarUsuarioEmEscola(req, res) {
    try {
      const { escolaId } = req.params;
      const { nome, email, senha, perfil } = req.body;

      if (!nome || !email || !senha || !perfil) {
        return res.status(400).json({
          sucesso: false,
          erro: 'Campos obrigatórios: nome, email, senha, perfil',
        });
      }

      if (senha.length < 6) {
        return res.status(400).json({
          sucesso: false,
          erro: 'A senha deve ter pelo menos 6 caracteres',
        });
      }

      const perfisValidos = [
        'admin', 'coordenador', 'professor', 'aluno', 'responsavel', 'secretaria',
      ];
      if (!perfisValidos.includes(perfil)) {
        return res.status(400).json({
          sucesso: false,
          erro: `Perfil inválido. Use: ${perfisValidos.join(', ')}`,
        });
      }

      const usuario = await MasterService.criarUsuarioEmEscola(escolaId, {
        nome, email, senha, perfil,
      });

      return res.status(201).json({
        sucesso: true,
        mensagem: 'Usuário criado com sucesso na escola',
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
      console.error('Erro ao criar usuário na escola (master):', err.message);

      if (
        err.message.includes('não encontrada') ||
        err.message.includes('desativada') ||
        err.message.includes('já cadastrado') ||
        err.message.includes('não encontrado') ||
        err.message.includes('inválido') ||
        err.message.includes('obrigatório')
      ) {
        return res.status(400).json({
          sucesso: false,
          erro: err.message,
        });
      }

      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao criar usuário',
      });
    }
  }

  /**
   * DELETE /master/escolas/:escolaId/usuarios/:usuarioId
   * Desativa um usuário de uma escola.
   */
  static async desativarUsuario(req, res) {
    try {
      const { escolaId, usuarioId } = req.params;
      const usuario = await MasterService.desativarUsuario(usuarioId, escolaId);

      if (!usuario) {
        return res.status(404).json({
          sucesso: false,
          erro: 'Usuário não encontrado nesta escola',
        });
      }

      return res.json({
        sucesso: true,
        mensagem: 'Usuário desativado com sucesso',
        dados: usuario,
      });
    } catch (err) {
      console.error('Erro ao desativar usuário (master):', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao desativar usuário',
      });
    }
  }
}

module.exports = MasterController;
