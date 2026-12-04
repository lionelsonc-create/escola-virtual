const EntregaService = require('../services/entregaService');

/**
 * Controller de Entregas — recebe requisições HTTP e delega ao serviço.
 * Isolamento: todas as operações usam o tenant_id do usuário autenticado.
 */
class EntregaController {
  /**
   * GET /atividades/:atividade_id/entregas
   * Lista entregas de uma atividade dentro do tenant do usuário.
   * Query params: status, aluno_id
   */
  static async listar(req, res) {
    try {
      const { atividade_id } = req.params;
      const tenant_id = req.tenant_id;
      const { status, aluno_id } = req.query;

      if (!atividade_id) {
        return res.status(400).json({
          sucesso: false,
          erro: 'atividade_id é obrigatório para listar entregas de uma atividade',
        });
      }

      const entregas = await EntregaService.listarEntregas(atividade_id, tenant_id, {
        status,
        aluno_id,
      });

      return res.json({
        sucesso: true,
        dados: entregas,
        total: entregas.length,
        atividade_id,
        tenant_id,
      });
    } catch (err) {
      console.error('Erro ao listar entregas:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao listar entregas',
      });
    }
  }

  /**
   * GET /entregas/:id
   * Busca uma entrega pelo ID dentro do tenant do usuário.
   */
  static async buscarPorId(req, res) {
    try {
      const { id } = req.params;
      const tenant_id = req.tenant_id;

      const entrega = await EntregaService.buscarEntregaPorId(id, tenant_id);

      if (!entrega) {
        return res.status(404).json({
          sucesso: false,
          erro: 'Entrega não encontrada',
        });
      }

      return res.json({
        sucesso: true,
        dados: entrega,
      });
    } catch (err) {
      console.error('Erro ao buscar entrega:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao buscar entrega',
      });
    }
  }

  /**
   * POST /atividades/:atividade_id/entregas
   * Cria ou atualiza uma entrega de aluno.
   * Alunos podem entregar apenas suas próprias entregas.
   * Professores podem entregar em nome de alunos (opcional).
   */
  static async criar(req, res) {
    try {
      const { atividade_id } = req.params;
      const tenant_id = req.tenant_id;
      const { aluno_id, arquivo_url, resposta_texto } = req.body;

      // Definir aluno: se informado no body, usar ele; senão, usar o usuário logado
      let alunoIdFinal = aluno_id || req.usuario.id;

      // Se o usuário não é professor/admin, só pode entregar para si mesmo
      if (!['admin', 'coordenador', 'secretaria', 'professor'].includes(req.usuario.perfil)) {
        if (alunoIdFinal !== req.usuario.id) {
          return res.status(403).json({
            sucesso: false,
            erro: 'Alunos só podem entregar atividades para si mesmos',
          });
        }
      }

      const entrega = await EntregaService.criarOuAtualizarEntrega(tenant_id, {
        atividade_id,
        aluno_id: alunoIdFinal,
        arquivo_url,
        resposta_texto,
      });

      return res.status(201).json({
        sucesso: true,
        mensagem: 'Entrega realizada com sucesso',
        dados: entrega,
      });
    } catch (err) {
      console.error('Erro ao criar entrega:', err.message);

      if (err.message.includes('não encontrada') || err.message.includes('permissão')) {
        return res.status(400).json({
          sucesso: false,
          erro: err.message,
        });
      }

      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao criar entrega',
      });
    }
  }

  /**
   * GET /entregas/minhas
   * Lista as entregas do usuário logado (aluno vê suas próprias entregas).
   * Query params: status
   */
  static async listarMinhas(req, res) {
    try {
      const tenant_id = req.tenant_id;
      const aluno_id = req.usuario.id;
      const { status } = req.query;

      const entregas = await EntregaService.listarEntregasAluno(aluno_id, tenant_id, {
        status,
      });

      return res.json({
        sucesso: true,
        dados: entregas,
        total: entregas.length,
        aluno_id,
      });
    } catch (err) {
      console.error('Erro ao listar minhas entregas:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao listar entregas',
      });
    }
  }

  /**
   * GET /entregas/pendentes-correcao
   * Lista entregas pendentes de correção para o professor logado.
   * Apenas professor, admin, coordenador, secretaria.
   */
  static async listarPendentesCorrecao(req, res) {
    try {
      const tenant_id = req.tenant_id;
      const professor_id = req.usuario.id;

      // Verificar permissão
      if (!['admin', 'coordenador', 'secretaria', 'professor'].includes(req.usuario.perfil)) {
        return res.status(403).json({
          sucesso: false,
          erro: 'Acesso negado: apenas professores e gestores podem ver entregas pendentes',
        });
      }

      const entregas = await EntregaService.listarPendentesCorrecao(tenant_id, professor_id);

      return res.json({
        sucesso: true,
        dados: entregas,
        total: entregas.length,
        professor_id,
      });
    } catch (err) {
      console.error('Erro ao listar pendentes de correção:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao listar entregas pendentes',
      });
    }
  }

  /**
   * PUT /entregas/:id/corrigir
   * Professor corrige uma entrega atribuindo nota e feedback.
   */
  static async corrigir(req, res) {
    try {
      const { id } = req.params;
      const tenant_id = req.tenant_id;
      const corrigido_por = req.usuario.id;
      const { nota, feedback } = req.body;

      // Verificar permissão
      if (!['admin', 'coordenador', 'secretaria', 'professor'].includes(req.usuario.perfil)) {
        return res.status(403).json({
          sucesso: false,
          erro: 'Acesso negado: apenas professores e gestores podem corrigir',
        });
      }

      if (nota === undefined && !feedback) {
        return res.status(400).json({
          sucesso: false,
          erro: 'Informe ao menos nota ou feedback para correção',
        });
      }

      const entrega = await EntregaService.corrigirEntrega(id, tenant_id, {
        nota,
        feedback,
        corrigido_por,
      });

      if (!entrega) {
        return res.status(404).json({
          sucesso: false,
          erro: 'Entrega não encontrada',
        });
      }

      return res.json({
        sucesso: true,
        mensagem: 'Entrega corrigida com sucesso',
        dados: entrega,
      });
    } catch (err) {
      console.error('Erro ao corrigir entrega:', err.message);

      if (err.message.includes('não encontrada') || err.message.includes('permissão')) {
        return res.status(400).json({
          sucesso: false,
          erro: err.message,
        });
      }

      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao corrigir entrega',
      });
    }
  }
}

module.exports = EntregaController;
