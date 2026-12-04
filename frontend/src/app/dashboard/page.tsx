'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/authStore';
import { api, setToken, type LinkCadastro } from '@/lib/api';
import { QrCode } from '@/components/QrCode';
import type { Aluno, Disciplina, Escola, ResumoAlunos, Turma } from '@/types';

export default function DashboardPage() {
  const router = useRouter();
  const usuario = useAuthStore((s) => s.usuario);
  const token = useAuthStore((s) => s.token);
  const estaAutenticado = useAuthStore((s) => s.estaAutenticado);
  const logout = useAuthStore((s) => s.logout);

  const podeGerenciar =
    usuario?.perfil === 'admin' ||
    usuario?.perfil === 'coordenador' ||
    usuario?.perfil === 'secretaria';

  const [erroAuth, setErroAuth] = useState<string | null>(null);

  // ---- Admin: cadastro de aluno via link/QR ----
  const [alunoNome, setAlunoNome] = useState('');
  const [alunoEmail, setAlunoEmail] = useState('');
  const [turmaId, setTurmaId] = useState('');
  const [disciplinaId, setDisciplinaId] = useState('');
  const [expiraEm, setExpiraEm] = useState('');
  const [links, setLinks] = useState<LinkCadastro[]>([]);
  const [linkCriado, setLinkCriado] = useState<LinkCadastro | null>(null);
  const [erroCadastro, setErroCadastro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  const [turmas, setTurmas] = useState<Turma[]>([]);
  const [disciplinas, setDisciplinas] = useState<Disciplina[]>([]);

  // ---- Gestão: meus alunos / matrículas ----
  const [alunos, setAlunos] = useState<Aluno[]>([]);
  const [resumoAlunos, setResumoAlunos] = useState<ResumoAlunos | null>(null);

  // ---- Master: criar escola / usuário ----
  const [escolas, setEscolas] = useState<Escola[]>([]);
  const [escolaIdUsuario, setEscolaIdUsuario] = useState('');
  const [nomeEscola, setNomeEscola] = useState('');
  const [emailEscola, setEmailEscola] = useState('');
  const [plano, setPlano] = useState<'basico' | 'premium' | 'enterprise'>('basico');
  const [criandoEscola, setCriandoEscola] = useState(false);
  const [erroEscola, setErroEscola] = useState<string | null>(null);

  const [nomeUsuario, setNomeUsuario] = useState('');
  const [emailUsuario, setEmailUsuario] = useState('');
  const [senhaUsuario, setSenhaUsuario] = useState('');
  const [perfilUsuario, setPerfilUsuario] = useState('professor');
  const [criandoUsuario, setCriandoUsuario] = useState(false);
  const [erroUsuario, setErroUsuario] = useState<string | null>(null);

  useEffect(() => {
    if (!estaAutenticado) {
      router.replace('/auth/login');
    }
  }, [estaAutenticado, router]);

  useEffect(() => {
    if (!token) return;
    async function carregarDados() {
      try {
        const resLinks = await api.listarLinksCadastro();
        setLinks(resLinks.dados ?? []);
      } catch {
        // ignora falhas de listagem
      }
      try {
        const resTurmas = await api.listarTurmas();
        setTurmas(resTurmas.dados ?? []);
      } catch {
        // ignora falhas de listagem
      }
      try {
        const resDisciplinas = await api.listarDisciplinas();
        setDisciplinas(resDisciplinas.dados ?? []);
      } catch {
        // ignora falhas de listagem
      }
      if (podeGerenciar) {
        try {
          const resAlunos = await api.listarAlunos();
          setAlunos(resAlunos.dados ?? []);
          setResumoAlunos(resAlunos.resumo ?? null);
        } catch {
          // ignora falhas de listagem
        }
      }
      if (usuario?.perfil === 'master') {
        try {
          const resEscolas = await api.listarEscolas();
          setEscolas(resEscolas.dados ?? []);
        } catch {
          // ignora falhas de listagem
        }
      }
    }
    carregarDados();
  }, [token, usuario?.perfil, podeGerenciar]);

  async function carregarAlunos() {
    try {
      const res = await api.listarAlunos();
      if (res.sucesso) {
        setAlunos(res.dados ?? []);
        setResumoAlunos(res.resumo ?? null);
      }
    } catch {
      // ignora falha ao atualizar
    }
  }

  async function handleLogout() {
    try {
      await api.logout();
    } catch {
      // ignora
    }
    logout();
    router.push('/');
  }

  async function handleCriarLink(e: FormEvent) {
    e.preventDefault();
    setSalvando(true);
    setErroCadastro(null);
    setLinkCriado(null);
    try {
      const res = await api.criarLinkCadastro({
        nome_aluno: alunoNome,
        email_aluno: alunoEmail,
        turma_id: turmaId || undefined,
        disciplina_id: disciplinaId || undefined,
        expira_em: expiraEm ? new Date(expiraEm).toISOString() : undefined,
      });
      if (res.sucesso && res.dados) {
        setLinkCriado(res.dados);
        try {
          const atualizados = await api.listarLinksCadastro();
          setLinks(atualizados.dados ?? []);
        } catch {
          // ignora falha ao atualizar a lista
        }
      } else {
        setErroCadastro(res.erro || 'Erro ao criar link de cadastro');
      }
    } catch {
      setErroCadastro('Erro de conexão ao criar link');
    } finally {
      setSalvando(false);
    }
  }

  async function handleCriarEscola(e: FormEvent) {
    e.preventDefault();
    setCriandoEscola(true);
    setErroEscola(null);
    try {
      const res = await api.criarEscola({
        nome: nomeEscola,
        nome_fantasia: nomeEscola,
        email: emailEscola,
        plano,
      });
      if (!res.sucesso) {
        setErroEscola(res.erro || 'Erro ao criar escola');
        return;
      }
      setNomeEscola('');
      setEmailEscola('');
      const atualizadas = await api.listarEscolas();
      setEscolas(atualizadas.dados ?? []);
    } catch {
      setErroEscola('Erro de conexão ao criar escola');
    } finally {
      setCriandoEscola(false);
    }
  }

  async function handleCriarUsuario(e: FormEvent) {
    e.preventDefault();
    setCriandoUsuario(true);
    setErroUsuario(null);
    try {
      const res = await api.criarUsuario(escolaIdUsuario, {
        nome: nomeUsuario,
        email: emailUsuario,
        senha: senhaUsuario,
        perfil: perfilUsuario,
      });
      if (!res.sucesso) setErroUsuario(res.erro || 'Erro ao criar usuário');
    } catch {
      setErroUsuario('Erro de conexão ao criar usuário');
    } finally {
      setCriandoUsuario(false);
    }
  }

  if (erroAuth) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="text-red-600">{erroAuth}</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <h1 className="text-lg font-bold text-slate-900">Escola Virtual — Dashboard</h1>
          <div className="flex items-center gap-3">
            <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-700 capitalize">
              {usuario?.perfil}
            </span>
            <button
              onClick={handleLogout}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-100"
            >
              Sair
            </button>
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-5xl px-4 py-8">
        <h2 className="mb-1 text-xl font-bold text-slate-900">
          Olá, {usuario?.nome || 'usuário'}!
        </h2>
        <p className="mb-6 text-sm text-slate-500">
          Painel inicial da plataforma. Selecione uma área no menu lateral.
        </p>

        {podeGerenciar && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="mb-4 text-lg font-semibold text-slate-900">
              📋 Cadastro de Alunos — Link / QR Code
            </h3>
            <form onSubmit={handleCriarLink} className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">Nome do aluno</label>
                <input
                  value={alunoNome}
                  onChange={(e) => setAlunoNome(e.target.value)}
                  required
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">E-mail do aluno</label>
                <input
                  type="email"
                  value={alunoEmail}
                  onChange={(e) => setAlunoEmail(e.target.value)}
                  required
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">Turma</label>
                <select value={turmaId} onChange={(e) => setTurmaId(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                  <option value="">— Selecionar turma —</option>
                  {turmas.map((t: Turma) => (
                    <option key={t.id} value={t.id}>
                      {t.nome} {t.ano_letivo ? `(ano ${t.ano_letivo})` : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">Disciplina</label>
                <select value={disciplinaId} onChange={(e) => setDisciplinaId(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                  <option value="">— Selecionar disciplina —</option>
                  {disciplinas.map((d: Disciplina) => (
                    <option key={d.id} value={d.id}>
                      {d.nome}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">Expira em</label>
                <input
                  type="datetime-local"
                  value={expiraEm}
                  onChange={(e) => setExpiraEm(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={salvando}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {salvando ? 'Criando...' : 'Criar link de matrícula'}
                </button>
              </div>
            </form>

            {erroCadastro && <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{erroCadastro}</p>}
            {linkCriado && (
              <div className="mt-4 flex flex-col gap-4 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800 sm:flex-row sm:items-center">
                <QrCode value={linkCriado.link_cadastro} size={160} alt="QR Code do link de matrícula" />
                <div className="min-w-0">
                  <p className="font-semibold">Link criado com sucesso!</p>
                  <p className="break-all">URL: {linkCriado.link_cadastro}</p>
                  <p className="break-all text-xs">Token: {linkCriado.token}</p>
                </div>
              </div>
            )}

            <div className="mt-6">
              <h4 className="mb-2 text-sm font-semibold text-slate-700">Links de matrícula recentes</h4>
              {links.length === 0 ? (
                <p className="text-sm text-slate-500">Nenhum link criado ainda.</p>
              ) : (
                <ul className="space-y-2">
                  {links.map((l) => (
                    <li key={l.id} className="flex items-center gap-3 rounded-lg border border-slate-200 px-3 py-2 text-sm">
                      <QrCode value={l.link_cadastro || l.qr_code_data || ''} size={72} alt={`QR Code de ${l.nome_aluno || l.email_aluno || 'aluno'}`} />
                      <div className="min-w-0">
                        <span className="font-medium">{l.nome_aluno || l.email_aluno || 'Aluno'}</span>
                        <span className="ml-2 text-slate-500">{l.usado ? 'Usado' : 'Disponível'}</span>
                        <div className="mt-1 break-all text-xs text-slate-600">{l.link_cadastro || l.qr_code_data}</div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {podeGerenciar && (
          <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h3 className="text-lg font-semibold text-slate-900">👩‍🎓 Meus alunos</h3>
              <button
                onClick={carregarAlunos}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-100"
              >
                Atualizar
              </button>
            </div>

            <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: 'Alunos', value: resumoAlunos?.total_alunos ?? alunos.length },
                { label: 'Matriculados', value: resumoAlunos?.alunos_matriculados ?? 0 },
                { label: 'Links usados', value: links.filter((l) => l.usado).length },
                { label: 'Links disponíveis', value: links.filter((l) => !l.usado).length },
              ].map((card) => (
                <div key={card.label} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                  <div className="text-xs text-slate-500">{card.label}</div>
                  <div className="text-xl font-bold text-slate-900">{card.value}</div>
                </div>
              ))}
            </div>

            {alunos.length === 0 ? (
              <p className="text-sm text-slate-500">
                Nenhum aluno cadastrado ainda. Crie um link de matrícula acima e compartilhe com o aluno.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
                      <th className="px-3 py-2">Aluno</th>
                      <th className="px-3 py-2">Turmas</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2">Cadastro</th>
                    </tr>
                  </thead>
                  <tbody>
                    {alunos.map((a) => (
                      <tr key={a.id} className="border-b border-slate-100 align-top">
                        <td className="px-3 py-2">
                          <div className="font-medium text-slate-900">{a.nome}</div>
                          <div className="text-xs text-slate-500">{a.email}</div>
                        </td>
                        <td className="px-3 py-2">
                          {a.turmas.length === 0 ? (
                            <span className="text-xs text-slate-400">Sem turma</span>
                          ) : (
                            <div className="flex flex-wrap gap-1">
                              {a.turmas.map((t) => (
                                <span
                                  key={t.id}
                                  className="rounded-full bg-blue-50 px-2 py-0.5 text-xs text-blue-700"
                                >
                                  {t.nome}
                                  {t.ano_letivo ? ` (${t.ano_letivo})` : ''}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2">
                          <span
                            className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                              a.turmas.length > 0
                                ? 'bg-green-50 text-green-700'
                                : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            {a.turmas.length > 0 ? 'Matriculado' : 'Sem matrícula'}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-xs text-slate-600">
                          {a.criado_em ? new Date(a.criado_em).toLocaleDateString('pt-BR') : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {usuario?.perfil === 'master' && (
          <div className="space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h3 className="mb-4 text-lg font-semibold text-slate-900">🏫 Criar Nova Escola</h3>
              <form onSubmit={handleCriarEscola} className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">Nome da escola</label>
                  <input value={nomeEscola} onChange={(e) => setNomeEscola(e.target.value)} required className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">E-mail</label>
                  <input type="email" value={emailEscola} onChange={(e) => setEmailEscola(e.target.value)} required className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">Plano</label>
                  <select value={plano} onChange={(e) => setPlano(e.target.value as 'basico' | 'premium' | 'enterprise')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                    <option value="basico">Básico</option>
                    <option value="premium">Premium</option>
                    <option value="enterprise">Enterprise</option>
                  </select>
                </div>
                <div className="flex items-end">
                  <button type="submit" disabled={criandoEscola} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60">
                    {criandoEscola ? 'Criando...' : 'Criar escola'}
                  </button>
                </div>
              </form>
              {erroEscola && <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{erroEscola}</p>}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h3 className="mb-4 text-lg font-semibold text-slate-900">👤 Criar Usuário em uma Escola</h3>
              <form onSubmit={handleCriarUsuario} className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">Escola</label>
                  <select value={escolaIdUsuario} onChange={(e) => setEscolaIdUsuario(e.target.value)} required className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                    <option value="">— Selecionar escola —</option>
                    {escolas.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.nome}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">Nome</label>
                  <input value={nomeUsuario} onChange={(e) => setNomeUsuario(e.target.value)} required className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">E-mail</label>
                  <input type="email" value={emailUsuario} onChange={(e) => setEmailUsuario(e.target.value)} required className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">Senha</label>
                  <input type="password" value={senhaUsuario} onChange={(e) => setSenhaUsuario(e.target.value)} required className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">Perfil</label>
                  <select value={perfilUsuario} onChange={(e) => setPerfilUsuario(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                    <option value="admin">admin</option>
                    <option value="coordenador">coordenador</option>
                    <option value="professor">professor</option>
                    <option value="aluno">aluno</option>
                    <option value="responsavel">responsavel</option>
                    <option value="secretaria">secretaria</option>
                  </select>
                </div>
                <div className="flex items-end">
                  <button type="submit" disabled={criandoUsuario} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60">
                    {criandoUsuario ? 'Criando...' : 'Criar usuário'}
                  </button>
                </div>
              </form>
              {erroUsuario && <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{erroUsuario}</p>}
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
