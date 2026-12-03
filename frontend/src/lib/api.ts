import type { Disciplina, Escola, Turma, Usuario } from '@/types';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

export interface ApiResponse<T = unknown> {
  sucesso: boolean;
  mensagem?: string;
  dados?: T;
  erro?: string;
}

let token: string | null = null;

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

  criarEscola: (data: Record<string, unknown>) =>
    request<unknown>('/master/escolas', { method: 'POST', body: JSON.stringify(data) }),

  criarUsuario: (
    escolaId: string,
    data: { nome: string; email: string; senha: string; perfil: string }
  ) => request<unknown>(`/master/escolas/${escolaId}/usuarios`, { method: 'POST', body: JSON.stringify(data) }),

  listarEscolas: () => request<Escola[]>('/master/escolas'),
};
