const CadastroAlunoLinkService = require('../services/cadastroAlunoLinkService');

/**
 * Controller de Cadastro de Alunos via Link / QR Code.
 */
class CadastroAlunoLinkController {
  /**
   * POST /cadastro-aluno/link
   * Cria um link de convite para matrícula de aluno.
   * Corpo: { nome_aluno, email_aluno, turma_id, disciplina_id, expira_em }
   */
  static async criarLink(req, res) {
    try {
      const tenant_id = req.tenant_id;
      const { nome_aluno, email_aluno, turma_id, disciplina_id, expira_em } = req.body;

      const link = await CadastroAlunoLinkService.criarLinkConvite(tenant_id, {
        nome_aluno,
        email_aluno,
        turma_id,
        disciplina_id,
        expira_em,
        criado_por: req.usuario.id,
      });

      return res.status(201).json({
        sucesso: true,
        mensagem: 'Link de convite criado com sucesso',
        dados: {
          id: link.id,
          token: link.token,
          link_cadastro: `${process.env.FRONTEND_URL || 'http://localhost:3001'}/cadastro?token=${link.token}`,
          qr_code_data: link.qr_code_data,
          nome_aluno: link.nome_aluno,
          email_aluno: link.email_aluno,
          expira_em: link.expira_em,
        },
      });
    } catch (err) {
      console.error('Erro ao criar link de cadastro:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao criar link de cadastro',
      });
    }
  }

  /**
   * GET /cadastro-aluno/links
   * Lista links de convite do tenant.
   * Query: ?usado=true/false
   */
  static async listarLinks(req, res) {
    try {
      const tenant_id = req.tenant_id;
      const { usado } = req.query;

      const links = await CadastroAlunoLinkService.listarLinks(tenant_id, { usado });

      const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3001';
      const dados = links.map((link) => ({
        ...link,
        link_cadastro: `${frontendUrl}/cadastro?token=${link.token}`,
      }));

      return res.json({
        sucesso: true,
        dados,
        total: dados.length,
      });
    } catch (err) {
      console.error('Erro ao listar links:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao listar links',
      });
    }
  }

  /**
   * GET /cadastro-aluno/validar/:token
   * Valida um token de link (para o aluno acessar).
   * Público — não requer autenticação.
   */
  static async validarToken(req, res) {
    try {
      const { token } = req.params;

      const resultado = await CadastroAlunoLinkService.validarToken(token);

      if (!resultado.valido) {
        return res.status(400).json({
          sucesso: false,
          erro: resultado.erro,
        });
      }

      return res.json({
        sucesso: true,
        dados: resultado.dados,
      });
    } catch (err) {
      console.error('Erro ao validar token:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao validar token',
      });
    }
  }

  /**
   * POST /cadastro-aluno/registrar/:token
   * Cadastra o aluno a partir de um link de convite (PÚBLICO).
   * Corpo: { nome?, email?, senha }
   */
  static async registrarAluno(req, res) {
    try {
      const { token } = req.params;
      const { nome, email, senha } = req.body;

      if (!senha || String(senha).length < 6) {
        return res.status(400).json({
          sucesso: false,
          erro: 'A senha deve ter pelo menos 6 caracteres',
        });
      }

      const resultado = await CadastroAlunoLinkService.registrarAluno(token, {
        nome,
        email,
        senha,
      });

      return res.status(201).json({
        sucesso: true,
        mensagem: 'Aluno cadastrado com sucesso',
        dados: resultado,
      });
    } catch (err) {
      console.error('Erro ao registrar aluno via link:', err.message);
      const msg = err.message || '';

      if (msg.includes('já cadastrado')) {
        return res.status(409).json({ sucesso: false, erro: msg });
      }

      if (
        msg.includes('não encontrado') ||
        msg.includes('já foi utilizado') ||
        msg.includes('expirou') ||
        msg.includes('Informe') ||
        msg.includes('senha')
      ) {
        return res.status(400).json({ sucesso: false, erro: msg });
      }

      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao cadastrar aluno',
      });
    }
  }

  /**
   * GET /cadastro-aluno/qrcode/:token
   * Gera dados do QR code para impressão/exibição.
   * Público — não requer autenticação.
   */
  static async gerarQRCode(req, res) {
    try {
      const { token } = req.params;

      const qrCode = await CadastroAlunoLinkService.gerarQRCode(token);

      if (!qrCode) {
        return res.status(404).json({
          sucesso: false,
          erro: 'QR code não encontrado ou link inválido',
        });
      }

      return res.json({
        sucesso: true,
        dados: qrCode,
      });
    } catch (err) {
      console.error('Erro ao gerar QR code:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao gerar QR code',
      });
    }
  }

  /**
   * POST /cadastro-aluno/link/:token/usar
   * Marca o link como usado após o cadastro do aluno.
   * Corpo: {} (usa o usuário autenticado)
   */
  static async marcarComoUsado(req, res) {
    try {
      const { token } = req.params;
      const usuarioId = req.usuario.id;

      const link = await CadastroAlunoLinkService.marcarComoUsado(token, usuarioId);

      if (!link) {
        return res.status(404).json({
          sucesso: false,
          erro: 'Link não encontrado',
        });
      }

      return res.json({
        sucesso: true,
        mensagem: 'Link marcado como utilizado',
        dados: link,
      });
    } catch (err) {
      console.error('Erro ao marcar link como usado:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao marcar link',
      });
    }
  }

  /**
   * GET /cadastro-aluno/estatisticas
   * Estatísticas de links de convite.
   */
  static async estatisticas(req, res) {
    try {
      const tenant_id = req.tenant_id;

      const estatisticas = await CadastroAlunoLinkService.estatisticasLinks(tenant_id);

      return res.json({
        sucesso: true,
        dados: estatisticas,
      });
    } catch (err) {
      console.error('Erro ao obter estatísticas de links:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao obter estatísticas',
      });
    }
  }
}

module.exports = CadastroAlunoLinkController;
