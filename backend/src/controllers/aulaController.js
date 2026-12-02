const AulaService = require('../services/aulaService');

/**
 * Controller de Aulas — recebe requisições HTTP e delega ao AulaService.
 * Isolamento: todas as operações usam o tenant_id do usuário autenticado.
 */
class AulaController {
  /**
   * GET /modulos/:modulo_id/aulas
   * Lista aulas de um módulo dentro do tenant do usuário.
   */
  static async listar(req, res) {
    try {
      const { modulo_id } = req.params;
      const tenant_id = req.tenant_id;
      const { publicado, busca } = req.query;

      const aulas = await AulaService.listarAulas(modulo_id, tenant_id, {
        publicado,
        busca,
      });

      // Adicionar contagem de exercícios para cada aula
      const aulasComContagem = await Promise.all(
        aulas.map(async (aula) => {
          const totalExercicios = await AulaService.contarExercicios(aula.id, tenant_id);
          return { ...aula, total_exercicios: totalExercicios };
        })
      );

      return res.json({
        sucesso: true,
        dados: aulasComContagem,
        total: aulasComContagem.length,
        modulo_id,
        tenant_id,
      });
    } catch (err) {
      console.error('Erro ao listar aulas:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao listar aulas',
      });
    }
  }

  /**
   * GET /aulas/:id
   * Busca uma aula pelo ID dentro do tenant do usuário.
   */
  static async buscarPorId(req, res) {
    try {
      const { id } = req.params;
      const tenant_id = req.tenant_id;

      const aula = await AulaService.buscarAulaPorId(id, tenant_id);

      if (!aula) {
        return res.status(404).json({
          sucesso: false,
          erro: 'Aula não encontrada',
        });
      }

      const totalExercicios = await AulaService.contarExercicios(id, tenant_id);

      return res.json({
        sucesso: true,
        dados: { ...aula, total_exercicios: totalExercicios },
      });
    } catch (err) {
      console.error('Erro ao buscar aula:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao buscar aula',
      });
    }
  }

  /**
   * POST /modulos/:modulo_id/aulas
   * Cria uma nova aula vinculada a um módulo.
   */
  static async criar(req, res) {
    try {
      const { modulo_id } = req.params;
      const tenant_id = req.tenant_id;
      const { nome, descricao, tipo, conteudo, video_url, arquivo_url, ordem } = req.body;

      if (!nome) {
        return res.status(400).json({
          sucesso: false,
          erro: 'Campo obrigatório: nome',
        });
      }

      const aula = await AulaService.criarAula(tenant_id, {
        modulo_id,
        nome,
        descricao,
        tipo,
        conteudo,
        video_url,
        arquivo_url,
        ordem,
      });

      return res.status(201).json({
        sucesso: true,
        mensagem: 'Aula criada com sucesso',
        dados: aula,
      });
    } catch (err) {
      console.error('Erro ao criar aula:', err.message);

      if (err.message.includes('não encontrado') || err.message.includes('obrigatório')) {
        return res.status(400).json({
          sucesso: false,
          erro: err.message,
        });
      }

      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao criar aula',
      });
    }
  }

  /**
   * PUT /aulas/:id
   * Atualiza uma aula existente dentro do tenant.
   */
  static async atualizar(req, res) {
    try {
      const { id } = req.params;
      const tenant_id = req.tenant_id;

      const aula = await AulaService.atualizarAula(id, tenant_id, req.body);

      if (!aula) {
        return res.status(404).json({
          sucesso: false,
          erro: 'Aula não encontrada',
        });
      }

      return res.json({
        sucesso: true,
        mensagem: 'Aula atualizada com sucesso',
        dados: aula,
      });
    } catch (err) {
      console.error('Erro ao atualizar aula:', err.message);

      if (err.message.includes('Nenhum campo')) {
        return res.status(400).json({
          sucesso: false,
          erro: err.message,
        });
      }

      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao atualizar aula',
      });
    }
  }

  /**
   * DELETE /aulas/:id
   * Despublica uma aula (soft delete de visibilidade) dentro do tenant.
   */
  static async desativar(req, res) {
    try {
      const { id } = req.params;
      const tenant_id = req.tenant_id;

      const aula = await AulaService.desativarAula(id, tenant_id);

      if (!aula) {
        return res.status(404).json({
          sucesso: false,
          erro: 'Aula não encontrada',
        });
      }

      return res.json({
        sucesso: true,
        mensagem: 'Aula despublicada com sucesso',
        dados: aula,
      });
    } catch (err) {
      console.error('Erro ao despublicar aula:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao despublicar aula',
      });
    }
  }

  /**
   * POST /aulas/:id/publicar
   * Publica uma aula (torna visível para alunos).
   */
  static async publicar(req, res) {
    try {
      const { id } = req.params;
      const tenant_id = req.tenant_id;

      const aula = await AulaService.publicarAula(id, tenant_id);

      if (!aula) {
        return res.status(404).json({
          sucesso: false,
          erro: 'Aula não encontrada',
        });
      }

      return res.json({
        sucesso: true,
        mensagem: 'Aula publicada com sucesso',
        dados: aula,
      });
    } catch (err) {
      console.error('Erro ao publicar aula:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao publicar aula',
      });
    }
  }
}

module.exports = AulaController;
