/**
 * Regras únicas de correção automática, usadas tanto pelo boletim
 * (respostaAvaliacaoService) quanto pelos relatórios (dashboardService).
 */

function normalizarGabarito(gabarito, respostaCorreta) {
  let arr = gabarito;

  if (typeof arr === 'string') {
    try {
      arr = JSON.parse(arr);
    } catch {
      arr = [arr];
    }
  }

  if (!Array.isArray(arr)) arr = [];

  if (arr.length === 0 && respostaCorreta) arr = [respostaCorreta];

  return arr
    .map((v) => String(v ?? '').trim())
    .filter((v) => v.length > 0);
}

function normalizarResposta(resposta) {
  if (Array.isArray(resposta)) {
    return resposta.map((v) => String(v ?? '').trim()).filter(Boolean);
  }

  const texto = String(resposta ?? '').trim();
  if (!texto) return [];

  // Resposta enviada como JSON: '["A","C"]'
  if (texto.startsWith('[')) {
    try {
      const parsed = JSON.parse(texto);
      if (Array.isArray(parsed)) {
        return parsed.map((v) => String(v ?? '').trim()).filter(Boolean);
      }
    } catch {
      // segue como texto normal
    }
  }

  // Resposta combinada: "A,C" | "A; C" | "A|C" | "A/C"
  if (/[,;|/]/.test(texto)) {
    return texto
      .split(/[,;|/]+/)
      .map((v) => v.trim())
      .filter(Boolean);
  }

  return [texto];
}

/**
 * Retorna true (acertou), false (errou) ou null (correção manual).
 */
function corrigirResposta({ tipo, gabarito, resposta_correta, resposta }) {
  const tipoNormalizado = String(tipo || 'multipla_escolha');

  if (tipoNormalizado === 'discursiva' || tipoNormalizado === 'associacao') {
    return null;
  }

  const respostasCorretas = normalizarGabarito(gabarito, resposta_correta).map((v) =>
    v.toUpperCase()
  );
  const respostasAluno = normalizarResposta(resposta).map((v) => v.toUpperCase());

  if (respostasCorretas.length === 0 || respostasAluno.length === 0) return false;

  if (tipoNormalizado === 'verdadeiro_falso') {
    return respostasAluno[0] === respostasCorretas[0];
  }

  // multipla_escolha e lacuna: qualquer alternativa correta marcada conta como acerto.
  return respostasAluno.some((respostaAluno) => respostasCorretas.includes(respostaAluno));
}

module.exports = {
  normalizarGabarito,
  normalizarResposta,
  corrigirResposta,
};
