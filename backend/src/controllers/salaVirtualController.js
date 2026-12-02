const SalaVirtualService = require('../services/salaVirtualService');

/**
 * Controller de Salas Virtuais — recebe requisições HTTP e delega ao SalaVirtualService.
 * Isolamento: todas as operações usam o tenant_id do usuário autenticado.
 */
class SalaVirtualController {
  /**
   * GET /salas
   * Lista salas virtuais do tenant do usuário logado.
   * Query params opcionais: ativa, busca, disciplina_id, turma_id, professor_id
   */
  static async listar(req, res) {
    try {
      const tenant_id = req.tenant_id;
      const { ativa, busca, disciplina_id, turma_id, professor_id } = req.query;

      const salas = await SalaVirtualService.listarSalas(tenant_id, {
        ativa,
        busca,
        disciplina_id,
        turma_id,
        professor_id,
      });

      // Adicionar contagem de alunos para cada sala
      const salasComContagem = await Promise.all(
        salas.map(async (sala) => {
          const totalAlunos = await SalaVirtualService.contarAlunos(sala.id, tenant_id);
          return { ...sala, total_alunos: totalAlunos };
        })
      );

      return res.json({
        sucesso: true,
        dados: salasComContagem,
        total: salasComContagem.length,
        tenant_id,
      });
    } catch (err) {
      console.error('Erro ao listar salas:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao listar salas',
      });
    }
  }

  /**
   * GET /salas/:id
   * Busca uma sala pelo ID dentro do tenant do usuário.
   */
  static async buscarPorId(req, res) {
    try {
      const { id } = req.params;
      const tenant_id = req.tenant_id;

      const sala = await SalaVirtualService.buscarSalaPorId(id, tenant_id);

      if (!sala) {
        return res.status(404).json({
          sucesso: false,
          erro: 'Sala não encontrada',
        });
      }

      const totalAlunos = await SalaVirtualService.contarAlunos(id, tenant_id);

      return res.json({
        sucesso: true,
        dados: { ...sala, total_alunos: totalAlunos },
      });
    } catch (err) {
      console.error('Erro ao buscar sala:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao buscar sala',
      });
    }
  }

  /**
   * GET /salas/codigo/:codigo_externo
   * Busca sala pelo código externo (para alunos entrarem).
   * Não requer autenticação por tenant (código é único globalmente),
   * mas retorna informações para validação.
   */
  static async buscarPorCodigo(req, res) {
    try {
      const { codigo_externo } = req.params;

      const sala = await SalaVirtualService.buscarSalaPorCodigo(codigo_externo);

      if (!sala) {
        return res.status(404).json({
          sucesso: false,
          erro: 'Código da sala não encontrado',
        });
      }

      if (!sala.ativa) {
        return res.status(403).json({
          sucesso: false,
          erro: 'Esta sala está inativa',
        });
      }

      return res.json({
        sucesso: true,
        dados: {
          id: sala.id,
          nome: sala.nome,
          codigo_externo: sala.codigo_externo,
          descricao: sala.descricao,
          turma_nome: sala.turma_nome,
          disciplina_nome: sala.disciplina_nome,
          professor_nome: sala.professor_nome,
          tenant_id: sala.tenant_id,
        },
      });
    } catch (err) {
      console.error('Erro ao buscar sala por código:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao buscar sala',
      });
    }
  }

  /**
   * POST /salas
   * Cria uma nova sala virtual vinculada ao tenant do usuário.
   * Perfis permitidos: admin, coordenador, secretaria, professor
   */
  static async criar(req, res) {
    try {
      const tenant_id = req.tenant_id;
      const { nome, turma_id, disciplina_id, professor_id, descricao, capa_url } = req.body;

      if (!nome) {
        return res.status(400).json({
          sucesso: false,
          erro: 'Campo obrigatório: nome',
        });
      }

      // Se professor_id não foi informado, usa o usuário logado (se for professor)
      let professorIdFinal = professor_id;
      if (!professorIdFinal && req.usuario.perfil === 'professor') {
        professorIdFinal = req.usuario.id;
      }

      const sala = await SalaVirtualService.criarSala(tenant_id, {
        nome,
        turma_id,
        disciplina_id,
        professor_id: professorIdFinal,
        descricao,
        capa_url,
      });

      return res.status(201).json({
        sucesso: true,
        mensagem: 'Sala virtual criada com sucesso',
        dados: sala,
      });
    } catch (err) {
      console.error('Erro ao criar sala:', err.message);

      if (
        err.message.includes('não encontrada') ||
        err.message.includes('obrigatório') ||
        err.message.includes('código único')
      ) {
        return res.status(400).json({
          sucesso: false,
          erro: err.message,
        });
      }

      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao criar sala',
      });
    }
  }

  /**
   * PUT /salas/:id
   * Atualiza uma sala existente dentro do tenant.
   */
  static async atualizar(req, res) {
    try {
      const { id } = req.params;
      const tenant_id = req.tenant_id;

      const sala = await SalaVirtualService.atualizarSala(id, tenant_id, req.body);

      if (!sala) {
        return res.status(404).json({
          sucesso: false,
          erro: 'Sala não encontrada',
        });
      }

      return res.json({
        sucesso: true,
        mensagem: 'Sala atualizada com sucesso',
        dados: sala,
      });
    } catch (err) {
      console.error('Erro ao atualizar sala:', err.message);

      if (err.message.includes('Nenhum campo') || err.message.includes('não encontrada')) {
        return res.status(400).json({
          sucesso: false,
          erro: err.message,
        });
      }

      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao atualizar sala',
      });
    }
  }

  /**
   * DELETE /salas/:id
   * Desativa uma sala (soft delete) dentro do tenant.
   */
  static async desativar(req, res) {
    try {
      const { id } = req.params;
      const tenant_id = req.tenant_id;

      const sala = await SalaVirtualService.desativarSala(id, tenant_id);

      if (!sala) {
        return res.status(404).json({
          sucesso: false,
          erro: 'Sala não encontrada',
        });
      }

      return res.json({
        sucesso: true,
        mensagem: 'Sala desativada com sucesso',
        dados: sala,
      });
    } catch (err) {
      console.error('Erro ao desativar sala:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao desativar sala',
      });
    }
  }
}

module.exports = SalaVirtualController;
