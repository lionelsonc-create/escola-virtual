const RespostaAvaliacaoService = require('../services/respostaAvaliacaoService');

/**
 * Controller de Respostas de Avaliação — recebe requisições HTTP e delega ao serviço.
 * Isolamento: todas as operações usam o tenant_id do usuário autenticado.
 */
class RespostaAvaliacaoController {
  /**
   * POST /avaliacoes/:avaliacao_id/tentativas
   * Inicia uma tentativa de avaliação para o aluno logado.
   * Corpo: {} (vazio, usa aluno do token)
   */
  static async iniciar(req, res) {
    try {
      const { avaliacao_id } = req.params;
      const tenant_id = req.tenant_id;
      const aluno_id = req.usuario.id;

      // Apenas alunos podem iniciar tentativas (ou qualquer perfil autenticado)
      const resultado = await RespostaAvaliacaoService.iniciarTentativa(tenant_id, {
        avaliacao_id,
        aluno_id,
      });

      return res.status(201).json({
        sucesso: true,
        mensagem: resultado.mensagem || 'Tentativa iniciada com sucesso',
        dados: resultado,
      });
    } catch (err) {
      console.error('Erro ao iniciar tentativa:', err.message);

      if (
        err.message.includes('não encontrada') ||
        err.message.includes('não publicada') ||
        err.message.includes('não possui questões')
      ) {
        return res.status(400).json({
          sucesso: false,
          erro: err.message,
        });
      }

      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao iniciar tentativa',
      });
    }
  }

  /**
   * POST /tentativas/:tentativa_id/respostas
   * Salvar resposta do aluno para uma questão.
   * Corpo: { questao_id, resposta }
   */
  static async salvarResposta(req, res) {
    try {
      const { tentativa_id } = req.params;
      const tenant_id = req.tenant_id;
      const { questao_id, resposta } = req.body;

      if (!questao_id) {
        return res.status(400).json({
          sucesso: false,
          erro: 'Campo obrigatório: questao_id',
        });
      }

      const resultado = await RespostaAvaliacaoService.salvarResposta(tenant_id, {
        tentativa_id,
        questao_id,
        resposta: resposta || '',
      });

      return res.json({
        sucesso: true,
        mensagem: 'Resposta salva com sucesso',
        dados: resultado,
      });
    } catch (err) {
      console.error('Erro ao salvar resposta:', err.message);

      if (
        err.message.includes('não encontrada') ||
        err.message.includes('não pertence') ||
        err.message.includes('já finalizada')
      ) {
        return res.status(400).json({
          sucesso: false,
          erro: err.message,
        });
      }

      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao salvar resposta',
      });
    }
  }

  /**
   * POST /tentativas/:tentativa_id/finalizar
   * Finalizar tentativa e corrigir automaticamente.
   */
  static async finalizar(req, res) {
    try {
      const { tentativa_id } = req.params;
      const tenant_id = req.tenant_id;

      const resultado = await RespostaAvaliacaoService.finalizarTentativa(tenant_id, {
        tentativa_id,
      });

      return res.json({
        sucesso: true,
        mensagem: 'Tentativa finalizada e corrigida com sucesso',
        dados: resultado,
      });
    } catch (err) {
      console.error('Erro ao finalizar tentativa:', err.message);

      if (
        err.message.includes('não encontrada') ||
        err.message.includes('já foi finalizada')
      ) {
        return res.status(400).json({
          sucesso: false,
          erro: err.message,
        });
      }

      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao finalizar tentativa',
      });
    }
  }

  /**
   * GET /tentativas/:tentativa_id/resultado
   * Buscar resultado de uma tentativa (nota final, detalhes).
   */
  static async buscarResultado(req, res) {
    try {
      const { tentativa_id } = req.params;
      const tenant_id = req.tenant_id;
      const aluno_id = req.usuario.id;

      // Se for aluno, só pode ver suas próprias tentativas
      let filtroAluno = aluno_id;
      if (['admin', 'coordenador', 'secretaria', 'professor'].includes(req.usuario.perfil)) {
        filtroAluno = null; // gestor vê qualquer tentativa
      }

      const resultado = await RespostaAvaliacaoService.buscarResultado(tenant_id, {
        tentativa_id,
        aluno_id: filtroAluno,
      });

      if (!resultado) {
        return res.status(404).json({
          sucesso: false,
          erro: 'Tentativa não encontrada',
        });
      }

      return res.json({
        sucesso: true,
        dados: resultado,
      });
    } catch (err) {
      console.error('Erro ao buscar resultado:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao buscar resultado',
      });
    }
  }

  /**
   * GET /aluno/tentativas
   * Listar tentativas do aluno logado.
   * Query: ?avaliacao_id=...
   */
  static async listarMinhasTentativas(req, res) {
    try {
      const tenant_id = req.tenant_id;
      const aluno_id = req.usuario.id;
      const { avaliacao_id } = req.query;

      const tentativas = await RespostaAvaliacaoService.listarTentativasAluno(
        aluno_id,
        tenant_id,
        { avaliacao_id }
      );

      return res.json({
        sucesso: true,
        dados: tentativas,
        total: tentativas.length,
        aluno_id,
      });
    } catch (err) {
      console.error('Erro ao listar tentativas do aluno:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao listar tentativas',
      });
    }
  }

  /**
   * GET /avaliacoes/:avaliacao_id/tentativas
   * Listar tentativas de uma avaliação (professor/gestor vê todos alunos).
   * Query: ?status=...&aluno_id=...
   */
  static async listarTentativasAvaliacao(req, res) {
    try {
      const { avaliacao_id } = req.params;
      const tenant_id = req.tenant_id;
      const { status, aluno_id } = req.query;

      // Apenas professores e gestores
      if (!['admin', 'coordenador', 'secretaria', 'professor'].includes(req.usuario.perfil)) {
        return res.status(403).json({
          sucesso: false,
          erro: 'Acesso negado: apenas professores e gestores podem ver tentativas',
        });
      }

      const tentativas = await RespostaAvaliacaoService.listarTentativasAvaliacao(
        avaliacao_id,
        tenant_id,
        { status, aluno_id }
      );

      return res.json({
        sucesso: true,
        dados: tentativas,
        total: tentativas.length,
        avaliacao_id,
      });
    } catch (err) {
      console.error('Erro ao listar tentativas da avaliação:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao listar tentativas',
      });
    }
  }
}

module.exports = RespostaAvaliacaoController;
