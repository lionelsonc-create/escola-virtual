export default function HomePage() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

  return (
    <main className="mx-auto flex min-h-screen max-w-4xl flex-col items-center justify-center px-6 py-16 text-center">
      <span className="mb-4 rounded-full bg-blue-100 px-4 py-1 text-sm font-medium text-blue-700">
        Plataforma EAD Multi-tenant
      </span>
      <h1 className="mb-4 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
        Escola Virtual
      </h1>
      <p className="mb-8 max-w-2xl text-lg text-slate-600">
        Ambiente educacional com isolamento por escola (tenant_id), turmas, salas virtuais,
        avaliações, boletim escolar e integração com a BNCC.
      </p>
      <div className="flex flex-col items-center gap-4 sm:flex-row">
        <a
          href="/escola-virtual/auth/login"
          className="rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-blue-700"
        >
          Acessar o sistema
        </a>
        <a
          href="/escola-virtual/dashboard"
          className="rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
        >
          Ir para o Dashboard
        </a>
      </div>
      <div className="mt-10 rounded-xl border border-slate-200 bg-white p-6 text-left shadow-sm">
        <p className="text-sm font-medium text-slate-500">API Backend configurada</p>
        <code className="mt-1 block text-sm text-blue-600">{apiUrl}</code>
      </div>
    </main>
  );
}
