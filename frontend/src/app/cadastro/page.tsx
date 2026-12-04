'use client';

import { Suspense, useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'next/navigation';
import { api, type LinkCadastro } from '@/lib/api';

function CadastroForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';

  const [link, setLink] = useState<LinkCadastro | null>(null);
  const [validando, setValidando] = useState(true);
  const [erroLink, setErroLink] = useState<string | null>(null);

  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [confirmar, setConfirmar] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [concluido, setConcluido] = useState(false);

  useEffect(() => {
    let ativo = true;

    async function validar() {
      if (!token) {
        setErroLink('Link de matrícula inválido: token ausente.');
        setValidando(false);
        return;
      }

      try {
        const res = await api.validarTokenCadastro(token);
        if (!ativo) return;

        if (!res.sucesso || !res.dados) {
          setErroLink(res.erro || 'Link de matrícula inválido ou expirado.');
          return;
        }

        setLink(res.dados);
        setNome(res.dados.nome_aluno || '');
        setEmail(res.dados.email_aluno || '');
      } catch {
        if (ativo) {
          setErroLink('Erro de conexão com o servidor. Tente novamente mais tarde.');
        }
      } finally {
        if (ativo) setValidando(false);
      }
    }

    validar();
    return () => {
      ativo = false;
    };
  }, [token]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErro(null);

    if (senha.length < 6) {
      setErro('A senha deve ter pelo menos 6 caracteres.');
      return;
    }
    if (senha !== confirmar) {
      setErro('As senhas não conferem.');
      return;
    }

    setCarregando(true);
    try {
      const res = await api.registrarAlunoViaToken(token, {
        nome: nome.trim() || undefined,
        email: email.trim() || undefined,
        senha,
      });

      if (!res.sucesso) {
        setErro(res.erro || 'Não foi possível concluir o cadastro.');
        return;
      }

      setConcluido(true);
    } catch {
      setErro('Erro de conexão com o servidor. Tente novamente.');
    } finally {
      setCarregando(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-16">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="mb-2 text-2xl font-bold text-slate-900">Matrícula de Aluno</h1>
        <p className="mb-6 text-sm text-slate-500">
          Preencha seus dados para criar seu acesso à Escola Virtual.
        </p>

        {validando && <p className="text-sm text-slate-500">Validando link de matrícula...</p>}

        {!validando && erroLink && (
          <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">
            {erroLink}
          </div>
        )}

        {!validando && !erroLink && concluido && (
          <div className="space-y-4">
            <div className="rounded-lg bg-green-50 px-3 py-3 text-sm text-green-700">
              Cadastro concluído com sucesso! Agora você já pode entrar na plataforma.
            </div>
            <a
              href="/escola-virtual/auth/login"
              className="block w-full rounded-lg bg-blue-600 py-2 text-center text-sm font-semibold text-white transition hover:bg-blue-700"
            >
              Ir para o login
            </a>
          </div>
        )}

        {!validando && !erroLink && !concluido && link && (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="nome" className="mb-1 block text-sm font-medium text-slate-700">
                Nome completo
              </label>
              <input
                id="nome"
                type="text"
                required
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder="Seu nome"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label htmlFor="email" className="mb-1 block text-sm font-medium text-slate-700">
                E-mail
              </label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seu@email.com"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label htmlFor="senha" className="mb-1 block text-sm font-medium text-slate-700">
                Senha
              </label>
              <input
                id="senha"
                type="password"
                required
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                placeholder="Mínimo de 6 caracteres"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label htmlFor="confirmar" className="mb-1 block text-sm font-medium text-slate-700">
                Confirmar senha
              </label>
              <input
                id="confirmar"
                type="password"
                required
                value={confirmar}
                onChange={(e) => setConfirmar(e.target.value)}
                placeholder="Repita a senha"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
              />
            </div>

            {erro && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{erro}</p>}

            <button
              type="submit"
              disabled={carregando}
              className="w-full rounded-lg bg-blue-600 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60"
            >
              {carregando ? 'Cadastrando...' : 'Criar meu acesso'}
            </button>
          </form>
        )}

        <p className="mt-6 text-center text-sm text-slate-500">
          Já tem conta?{' '}
          <a href="/escola-virtual/auth/login" className="font-medium text-blue-600 hover:underline">
            Entrar
          </a>
        </p>
      </div>
    </main>
  );
}

export default function CadastroPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-16">
          <p className="text-sm text-slate-500">Carregando...</p>
        </main>
      }
    >
      <CadastroForm />
    </Suspense>
  );
}
