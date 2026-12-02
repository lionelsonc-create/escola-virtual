const BNCCApiService = require('../services/bnccApiService');
const { query } = require('../db/connection');

/**
 * Controller de Integração com a API BNCC — busca de habilidades oficiais da BNCC.
 * Permite importar habilidades da BNCC como questões do banco local.
 */
class BNCCController {
  /**
   * GET /bncc/habilidade/:codigo
   * Consulta uma habilidade específica da BNCC pelo código oficial.
   */
  static async consultarHabilidade(req, res) {
    try {
      const { codigo } = req.params;

      if (!codigo) {
        return res.status(400).json({
          sucesso: false,
          erro: 'Código da habilidade BNCC é obrigatório',
        });
      }

      const habilidade = await BNCCApiService.consultarHabilidade(codigo);

      if (!habilidade) {
        return res.status(404).json({
          sucesso: false,
          erro: 'Habilidade não encontrada na BNCC',
        });
      }

      return res.json({
        sucesso: true,
        dados: habilidade,
      });
    } catch (err) {
      console.error('Erro ao consultar habilidade BNCC:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao consultar a BNCC',
      });
    }
  }

  /**
   * POST /bncc/buscar
   * Busca habilidades na BNCC por tema (busca semântica).
   * Corpo: { tema: "volume" }
   */
  static async buscarPorTema(req, res) {
    try {
      const { tema } = req.body;

      if (!tema || tema.trim().length < 3) {
        return res.status(400).json({
          sucesso: false,
          erro: 'Informe um tema com pelo menos 3 caracteres',
        });
      }

      const resultado = await BNCCApiService.buscarPorTema(tema);

      if (!resultado) {
        return res.status(404).json({
          sucesso: false,
          erro: 'Nenhuma habilidade encontrada na BNCC para este tema',
        });
      }

      return res.json({
        sucesso: true,
        dados: resultado,
      });
    } catch (err) {
      console.error('Erro na busca BNCC:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno na busca da BNCC',
      });
    }
  }

  /**
   * POST /bncc/importar-questoes
   * Importa habilidades da BNCC como questões para o banco local.
   * Corpo: { tema: "volume" }
   * As questões importadas ficam marcadas com origem = 'bncc_api' e código BNCC.
   */
  static async importarQuestoes(req, res) {
    try {
      const { tema } = req.body;
      const tenant_id = req.tenant_id;

      if (!tema || tema.trim().length < 3) {
        return res.status(400).json({
          sucesso: false,
          erro: 'Informe um tema com pelo menos 3 caracteres',
        });
      }

      const resultado = await BNCCApiService.importarHabilidadesParaQuestoes(
        tenant_id,
        tema
      );

      if (resultado.importadas === 0) {
        return res.status(404).json({
          sucesso: false,
          erro: 'Nenhuma habilidade BNCC encontrada para importar',
        });
      }

      // Inserir as questões importadas no banco local
      const questoesInseridas = [];
      for (const q of resultado.questoes) {
        const inserida = await query(
          `INSERT INTO questoes (tenant_id, enunciado, tipo, alternativas, resposta_correta, pontuacao, dificuldade, codigo_bncc, origem)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
           RETURNING id, enunciado, tipo, codigo_bncc, origem`,
          [
            q.tenant_id,
            q.enunciado,
            q.tipo,
            JSON.stringify(q.alternativas),
            q.resposta_correta,
            q.pontuacao,
            q.dificuldade,
            q.codigo_bncc,
            q.origem,
          ]
        );
        questoesInseridas.push(inserida.rows[0]);
      }

      return res.status(201).json({
        sucesso: true,
        mensagem: `${resultado.importadas} questão(ões) importada(s) da BNCC`,
        dados: questoesInseridas,
      });
    } catch (err) {
      console.error('Erro ao importar questões BNCC:', err.message);
      return res.status(500).json({
        sucesso: false,
        erro: 'Erro interno ao importar questões da BNCC',
      });
    }
  }
}

module.exports = BNCCController;
