const { query } = require('../db/connection');

/**
 * Serviço de Integração com a API BNCC (bncc.api.br)
 * Configure BNCC_API_KEY nas variáveis de ambiente.
 * Endpoints:
 *   GET  /habilidades/{codigo}     — consulta habilidade por código
 *   POST /busca-semantica          — busca por tema/título
 */
class BNCCApiService {
  static get BASE_URL() {
    return process.env.BNCC_API_URL || 'https://bncc.api.br/api/v1';
  }

  static get API_KEY() {
    return process.env.BNCC_API_KEY || '';
  }

  /**
   * Consulta uma habilidade específica da BNCC pelo código.
   * Ex: EM13MAT101, EF05MA21, etc.
   */
  static async consultarHabilidade(codigo) {
    if (!codigo) return null;

    const url = `${this.BASE_URL}/habilidades/${codigo.trim()}`;
    try {
      const resposta = await fetch(url, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${this.API_KEY}`,
          'Content-Type': 'application/json',
        },
      });

      if (!resposta.ok) {
        if (resposta.status === 404) return null;
        throw new Error(`API BNCC retornou ${resposta.status}`);
      }

      return await resposta.json();
    } catch (err) {
      console.error(`Erro ao consultar habilidade BNCC ${codigo}:`, err.message);
      return null;
    }
  }

  /**
   * Busca habilidades na BNCC por tema (busca semântica).
   * Ex: "volume", "frações", "fotossíntese", etc.
   */
  static async buscarPorTema(query) {
    if (!query) return null;

    const url = `${this.BASE_URL}/busca-semantica`;
    try {
      const resposta = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ query }),
      });

      if (!resposta.ok) {
        throw new Error(`API BNCC retornou ${resposta.status}`);
      }

      return await resposta.json();
    } catch (err) {
      console.error(`Erro na busca semântica BNCC "${query}":`, err.message);
      return null;
    }
  }

  /**
   * Importa habilidades da BNCC para o banco de questões locais.
   * Converte o retorno da API no formato de questão.
   */
  static async importarHabilidadesParaQuestoes(tenant_id, tema) {
    const resultado = await this.buscarPorTema(tema);
    if (!resultado) return { importadas: 0, questoes: [] };

    // Extrair códigos da resposta (texto com formato "- EF05MA21: descricao")
    const textoResposta = resultado.resposta || '';
    const codigos = [...new Set(textoResposta.match(/\b[A-Z]{2}\d{2}[A-Z]{2}\d{2,3}\b/g))];

    const questoesImportadas = [];

    for (const codigo of codigos) {
      const habilidade = await this.consultarHabilidade(codigo);
      if (!habilidade) continue;

      const descricao = habilidade.descricao || habilidade.habilidade || '';
      const area = habilidade.area_conhecimento || '';

      // Criar questão baseada na habilidade BNCC
      const questao = {
        tenant_id,
        enunciado: `Com base na habilidade BNCC ${codigo}: ${descricao}`,
        tipo: 'multipla_escolha',
        alternativas: [
          `Alternativa A relacionada a ${codigo}`,
          `Alternativa B relacionada a ${codigo}`,
          `Alternativa C relacionada a ${codigo}`,
          `Alternativa D relacionada a ${codigo}`,
        ],
        resposta_correta: 'A',
        pontuacao: 1,
        dificuldade: 'medio',
        codigo_bncc: codigo,
        origem: 'bncc_api',
      };

      questoesImportadas.push(questao);
    }

    return { importadas: questoesImportadas.length, questoes: questoesImportadas };
  }
}

module.exports = BNCCApiService;
