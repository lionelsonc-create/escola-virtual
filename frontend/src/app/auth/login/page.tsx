'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/authStore';
import { api, setToken } from '@/lib/api';

export default function LoginPage() {
  const router = useRouter();
  const login = useAuthStore((s) => s.login);
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [tenant_id, setTenant_id] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setCarregando(true);
    setErro(null);
    try {
      const res = await api.login(email.trim(), senha, tenant_id.trim() || undefined);
      if (!res.sucesso || !res.dados?.token) {
        setErro(res.erro || 'E-mail ou senha inválidos');
        return;
      }
      setToken(res.dados.token);
      login(res.dados.token, res.dados.usuario, null);
      router.push('/dashboard');
    } catch {
      setErro('Erro de conexão com o servidor. Verifique se o backend está online.');
    } finally {
      setCarregando(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-16">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="mb-2 text-2xl font-bold text-slate-900">Escola Virtual</h1>
        <p className="mb-6 text-sm text-slate-500">
          Acesse o painel da plataforma multi-tenant.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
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
              placeholder="master@escolavirtual.com"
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
              placeholder="••••••••"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label htmlFor="tenant_id" className="mb-1 block text-sm font-medium text-slate-700">
              ID da Escola (tenant) — opcional para Master
            </label>
            <input
              id="tenant_id"
              value={tenant_id}
              onChange={(e) => setTenant_id(e.target.value)}
              placeholder="UUID da escola (ex: para admin)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
            />
          </div>

          {erro && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{erro}</p>}

          <button
            type="submit"
            disabled={carregando}
            className="w-full rounded-lg bg-blue-600 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60"
          >
            {carregando ? 'Entrando...' : 'Entrar'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-500">
          <a href="/escola-virtual/" className="font-medium text-blue-600 hover:underline">
            Voltar ao início
          </a>
        </p>
      </div>
    </main>
  );
}
