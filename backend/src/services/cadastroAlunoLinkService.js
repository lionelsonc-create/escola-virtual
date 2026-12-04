const { query } = require('../db/connection');
const crypto = require('crypto');
const AuthService = require('./authService');

/**
 * Serviço de Cadastro de Alunos via Link / QR Code.
 * Permite gerar links únicos e QR codes para matrícula de alunos.
 * Isolamento multi-tenant: toda operação filtra por tenant_id.
 */
class CadastroAlunoLinkService {
  /**
   * Gera um token único para link de convite.
   */
  static gerarToken() {
    return crypto.randomBytes(32).toString('hex');
  }

  /**
   * Cria um link de convite para cadastro de aluno.
   */
  static async criarLinkConvite(tenant_id, { nome_aluno, email_aluno, turma_id, disciplina_id, expira_em, criado_por }) {
    const token = this.gerarToken();
    const qrCodeData = `${process.env.FRONTEND_URL || 'http://localhost:3001'}/cadastro?token=${token}`;

    const res = await query(
      `INSERT INTO cadastro_aluno_link (tenant_id, token, qr_code_data, nome_aluno,
               email_aluno, perfil, turma_id, disciplina_id, expira_em, criado_por)
       VALUES ($1, $2, $3, $4, $5, 'aluno', $6, $7, $8, $9)
       RETURNING id, token, qr_code_data, nome_aluno, email_aluno, perfil,
                 turma_id, disciplina_id, usado, expira_em, criado_em`,
      [tenant_id, token, qrCodeData, nome_aluno || null, email_aluno || null,
       turma_id || null, disciplina_id || null, expira_em || null, criado_por || null]
    );
    return res.rows[0];
  }

  /**
   * Lista links de convite de um tenant.
   */
  static async listarLinks(tenant_id, { usado }) {
    let sql = `
      SELECT id, token, qr_code_data, nome_aluno, email_aluno, perfil,
             turma_id, disciplina_id, usado, usado_em, expira_em, criado_em
      FROM cadastro_aluno_link
      WHERE tenant_id = $1
    `;
    const valores = [tenant_id];
    let idx = 2;

    if (usado !== undefined) {
      sql += ` AND usado = $${idx}`;
      valores.push(usado === 'true');
      idx++;
    }

    sql += ` ORDER BY criado_em DESC`;

    const res = await query(sql, valores);
    return res.rows;
  }

  /**
   * Valida um token de convite (para o aluno acessar o link).
   */
  static async validarToken(token) {
    const res = await query(
      `SELECT id, tenant_id, token, nome_aluno, email_aluno, perfil,
              turma_id, disciplina_id, usado, expira_em
       FROM cadastro_aluno_link
       WHERE token = $1`,
      [token]
    );

    if (res.rows.length === 0) {
      return { valido: false, erro: 'Link de convite não encontrado' };
    }

    const link = res.rows[0];

    if (link.usado) {
      return { valido: false, erro: 'Este link já foi utilizado' };
    }

    if (link.expira_em && new Date(link.expira_em) < new Date()) {
      return { valido: false, erro: 'Este link expirou' };
    }

    return { valido: true, dados: link };
  }

  /**
   * Cadastra o aluno a partir de um token de convite (fluxo público).
   * Cria o usuário no tenant do link, matricula na turma (se houver) e
   * marca o link como utilizado.
   */
  static async registrarAluno(token, { nome, email, senha }) {
    const validacao = await this.validarToken(token);
    if (!validacao.valido) {
      throw new Error(validacao.erro);
    }

    const link = validacao.dados;
    const nomeFinal = (link.nome_aluno && String(link.nome_aluno).trim()) || (nome && String(nome).trim());
    const emailFinal = (link.email_aluno && String(link.email_aluno).trim()) || (email && String(email).trim());

    if (!nomeFinal || !emailFinal || !senha) {
      throw new Error('Informe nome, e-mail e senha');
    }
    if (String(senha).length < 6) {
      throw new Error('A senha deve ter pelo menos 6 caracteres');
    }

    const usuario = await AuthService.cadastrarUsuario({
      nome: nomeFinal,
      email: emailFinal,
      senha,
      perfil: link.perfil || 'aluno',
      tenant_id: link.tenant_id,
    });

    if (link.turma_id) {
      await query(
        `INSERT INTO matriculas (tenant_id, aluno_id, turma_id, status)
         VALUES ($1, $2, $3, 'ativa')
         ON CONFLICT (aluno_id, turma_id, tenant_id) DO NOTHING`,
        [link.tenant_id, usuario.id, link.turma_id]
      );
    }

    await this.marcarComoUsado(token, usuario.id);

    return {
      usuario,
      turma_id: link.turma_id || null,
      disciplina_id: link.disciplina_id || null,
    };
  }

  /**
   * Marca o link como usado após o cadastro do aluno.
   */
  static async marcarComoUsado(token, usuarioId) {
    const res = await query(
      `UPDATE cadastro_aluno_link
       SET usado = true, usado_em = NOW(), usado_por = $1
       WHERE token = $2
       RETURNING id, token, usado, usado_em`,
      [usuarioId, token]
    );
    return res.rows[0] || null;
  }

  /**
   * Gera dados do QR code para impressão/exibição.
   */
  static async gerarQRCode(token) {
    const link = await this.validarToken(token);
    if (!link.valido) {
      return null;
    }

    const dadosQR = {
      token: link.dados.token,
      tipo: 'cadastro_aluno',
      nome_aluno: link.dados.nome_aluno,
      email_aluno: link.dados.email_aluno,
      url: `${process.env.FRONTEND_URL || 'http://localhost:3001'}/cadastro?token=${token}`,
    };

    return {
      token: link.dados.token,
      url: dadosQR.url,
      qr_code_data: JSON.stringify(dadosQR),
      nome_aluno: link.dados.nome_aluno,
      email_aluno: link.dados.email_aluno,
    };
  }

  /**
   * Estatísticas de links de convite.
   */
  static async estatisticasLinks(tenant_id) {
    const total = await query(
      'SELECT COUNT(*) AS total FROM cadastro_aluno_link WHERE tenant_id = $1',
      [tenant_id]
    );

    const usados = await query(
      'SELECT COUNT(*) AS total FROM cadastro_aluno_link WHERE tenant_id = $1 AND usado = true',
      [tenant_id]
    );

    const expirados = await query(
      `SELECT COUNT(*) AS total FROM cadastro_aluno_link
       WHERE tenant_id = $1 AND expira_em < NOW() AND usado = false`,
      [tenant_id]
    );

    return {
      total_links: parseInt(total.rows[0].total),
      links_usados: parseInt(usados.rows[0].total),
      links_disponiveis: parseInt(total.rows[0].total) - parseInt(usados.rows[0].total),
      links_expirados: parseInt(expirados.rows[0].total),
    };
  }
}

module.exports = CadastroAlunoLinkService;
