import type { Aluno, Disciplina, Escola, ResumoAlunos, Turma, Usuario } from '@/types';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

export interface ApiResponse<T = unknown> {
  sucesso: boolean;
  mensagem?: string;
  dados?: T;
  erro?: string;
  resumo?: ResumoAlunos;
  total?: number;
}

let token: string | null = null;

/**
 * Restaura o token salvo pelo zustand (persist) quando a página é recarregada.
 * Sem isso, o dashboard apareceria "logado" mas as chamadas à API iriam sem
 * o header Authorization e retornariam 401.
 */
function restaurarToken() {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem('escola-virtual-auth');
    if (!raw) return;
    const parsed = JSON.parse(raw) as { state?: { token?: string | null } };
    if (parsed?.state?.token) token = parsed.state.token;
  } catch {
    // ignora storage inválido
  }
}

restaurarToken();

export function setToken(t: string | null) {
  token = t;
}

export function getToken(): string | null {
  return token;
}

function headers(): Record<string, string> {
  const h: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) h['Authorization'] = `Bearer ${token}`;
  return h;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<ApiResponse<T>> {
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: { ...headers(), ...((options.headers as Record<string, string>) || {}) },
  });
  const data = (await res.json().catch(() => ({}))) as ApiResponse<T>;
  return data;
}

export interface LinkCadastro {
  id: string;
  token: string;
  link_cadastro: string;
  qr_code_data: string;
  nome_aluno: string | null;
  email_aluno: string | null;
  expira_em: string | null;
  usado?: boolean;
  usado_em?: string;
}

export const api = {
  login: (email: string, senha: string, tenant_id?: string) =>
    request<{ token: string; usuario: Usuario }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, senha, ...(tenant_id ? { tenant_id } : {}) }),
    }),

  me: () => request<{ usuario: Usuario; escola: Escola | null }>('/auth/perfil'),

  logout: () => {
    token = null;
    return Promise.resolve({ sucesso: true } as ApiResponse<null>);
  },

  listarTurmas: () => request<Turma[]>('/turmas'),

  listarDisciplinas: () => request<Disciplina[]>('/disciplinas'),

  listarAlunos: () => request<Aluno[]>('/alunos'),

  criarLinkCadastro: (data: {
    nome_aluno: string;
    email_aluno: string;
    turma_id?: string;
    disciplina_id?: string;
    expira_em?: string;
  }) =>
    request<LinkCadastro>('/cadastro-aluno/link', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  listarLinksCadastro: (usado?: boolean) =>
    request<LinkCadastro[]>(`/cadastro-aluno/links${usado !== undefined ? `?usado=${usado}` : ''}`),

  validarTokenCadastro: (token: string) =>
    request<LinkCadastro>(`/cadastro-aluno/validar/${token}`),

  registrarAlunoViaToken: (
    token: string,
    data: { nome?: string; email?: string; senha: string }
  ) =>
    request<{ usuario: Usuario }>(`/cadastro-aluno/registrar/${token}`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  criarEscola: (data: Record<string, unknown>) =>
    request<unknown>('/master/escolas', { method: 'POST', body: JSON.stringify(data) }),

  criarUsuario: (
    escolaId: string,
    data: { nome: string; email: string; senha: string; perfil: string }
  ) => request<unknown>(`/master/escolas/${escolaId}/usuarios`, { method: 'POST', body: JSON.stringify(data) }),

  listarEscolas: () => request<Escola[]>('/master/escolas'),
};
