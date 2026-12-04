export type PerfilUsuario =
  | 'master'
  | 'admin'
  | 'coordenador'
  | 'professor'
  | 'aluno'
  | 'responsavel'
  | 'secretaria';

export interface Usuario {
  id: string;
  nome: string;
  email: string;
  perfil: PerfilUsuario;
  tenant_id: string; // ID da escola (multi-tenant)
  foto_url?: string;
  ativo: boolean;
}

export interface Escola {
  id: string;
  nome: string;
  nome_fantasia?: string;
  cnpj?: string;
  email: string;
  telefone?: string;
  endereco?: string;
  cidade?: string;
  uf?: string;
  cep?: string;
  logo_url?: string;
  plano: 'basico' | 'premium' | 'enterprise';
  ativo: boolean;
}

export interface Turma {
  id: string;
  tenant_id: string;
  nome: string;
  ano_letivo: number;
  turno?: 'manha' | 'tarde' | 'noite' | 'integral';
  capacidade?: number;
  sala_fisica?: string;
  ativa: boolean;
}

export interface Disciplina {
  id: string;
  tenant_id: string;
  nome: string;
  codigo?: string;
  carga_horaria?: number;
  ativa: boolean;
}

export interface TurmaResumo {
  id: string;
  nome: string;
  ano_letivo: number;
  turno?: string;
  status: string;
}

export interface Aluno {
  id: string;
  nome: string;
  email: string;
  ativo: boolean;
  criado_em: string;
  turmas: TurmaResumo[];
  ultima_matricula: string | null;
}

export interface ResumoAlunos {
  total_alunos: number;
  alunos_matriculados: number;
}

export interface SalaVirtual {
  id: string;
  tenant_id: string;
  turma_id?: string;
  disciplina_id?: string;
  professor_id?: string;
  nome: string;
  codigo_externo: string;
  descricao?: string;
  capa_url?: string;
  ativa: boolean;
}

export interface Atividade {
  id: string;
  tenant_id: string;
  sala_id: string;
  disciplina_id?: string;
  titulo: string;
  descricao?: string;
  tipo: 'tarefa' | 'prova' | 'questionario';
  instrucoes?: string;
  prazo_entrega?: string;
  pontuacao_maxima: number;
  permite_arquivo: boolean;
  publicado: boolean;
}

export interface Entrega {
  id: string;
  tenant_id: string;
  atividade_id: string;
  aluno_id: string;
  arquivo_url?: string;
  resposta_texto?: string;
  data_entrega: string;
  status: 'pendente' | 'entregue' | 'atrasada' | 'corrigida';
  nota?: number;
  feedback?: string;
}

export interface Notificacao {
  id: string;
  tenant_id: string;
  usuario_id: string;
  titulo: string;
  conteudo?: string;
  tipo: 'info' | 'aviso' | 'prazo' | 'nota' | 'mensagem';
  lida: boolean;
  link?: string;
  criado_em: string;
}

export interface AuthState {
  usuario: Usuario | null;
  escola: Escola | null;
  token: string | null;
  estaAutenticado: boolean;
  login: (token: string, usuario: Usuario, escola: Escola | null) => void;
  logout: () => void;
}
