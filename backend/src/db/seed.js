const bcrypt = require('bcryptjs');
const { query, pool } = require('./connection');

/**
 * Seed idempotente: pode rodar em todo boot do container (Fly.io auto-stop/start)
 * sem duplicar registros nem quebrar com erros de chave única.
 */

async function garantirEscola() {
  const cnpj = '12.345.678/0001-90';
  const existente = await query(
    'SELECT id, nome FROM escolas WHERE cnpj = $1 LIMIT 1',
    [cnpj]
  );

  if (existente.rowCount > 0) {
    console.log(`ℹ️  Escola já existe: ${existente.rows[0].nome}`);
    return existente.rows[0].id;
  }

  const criada = await query(
    `INSERT INTO escolas (nome, nome_fantasia, cnpj, email, telefone, cidade, uf, plano, ativo)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, true)
     RETURNING id, nome`,
    [
      'Escola Modelo Virtual',
      'Escola Modelo',
      cnpj,
      'contato@escolamodelo.edu.br',
      '(11) 3333-4444',
      'São Paulo',
      'SP',
      'premium',
    ]
  );

  console.log(`✅ Escola criada: ${criada.rows[0].nome} (${criada.rows[0].id})`);
  return criada.rows[0].id;
}

async function garantirUsuario({ nome, email, senha, tenantId }) {
  const existente = await query(
    tenantId
      ? 'SELECT id FROM usuarios WHERE email = $1 AND tenant_id = $2 LIMIT 1'
      : 'SELECT id FROM usuarios WHERE email = $1 AND tenant_id IS NULL LIMIT 1',
    tenantId ? [email, tenantId] : [email]
  );

  if (existente.rowCount > 0) {
    console.log(`ℹ️  Usuário já existe: ${email}`);
    return existente.rows[0].id;
  }

  const senhaHash = await bcrypt.hash(senha, 12);
  const criado = await query(
    `INSERT INTO usuarios (nome, email, senha_hash, tenant_id, ativo)
     VALUES ($1, $2, $3, $4, true)
     RETURNING id`,
    [nome, email, senhaHash, tenantId || null]
  );

  console.log(`✅ Usuário criado: ${email}`);
  return criado.rows[0].id;
}

async function garantirPerfilUsuario(usuarioId, perfilNome, tenantId) {
  const perfil = await query(
    'SELECT id FROM perfis WHERE nome = $1 LIMIT 1',
    [perfilNome]
  );

  if (perfil.rowCount === 0) {
    throw new Error(`Perfil "${perfilNome}" não encontrado`);
  }

  const perfilId = perfil.rows[0].id;

  // UNIQUE(usuario_id, perfil_id, tenant_id) não trata NULL como duplicado,
  // então usamos NOT EXISTS para cobrir também o master (tenant_id NULL).
  await query(
    `INSERT INTO usuario_perfis (usuario_id, perfil_id, tenant_id, ativo)
     SELECT $1, $2, $3, true
     WHERE NOT EXISTS (
       SELECT 1 FROM usuario_perfis
       WHERE usuario_id = $1 AND perfil_id = $2
         AND (tenant_id = $3 OR (tenant_id IS NULL AND $3 IS NULL))
     )`,
    [usuarioId, perfilId, tenantId || null]
  );
}

async function garantirTurma(tenantId) {
  const existente = await query(
    `SELECT id FROM turmas
     WHERE tenant_id = $1 AND nome = $2 AND ano_letivo = $3
     LIMIT 1`,
    [tenantId, '6º Ano A', 2026]
  );

  if (existente.rowCount > 0) {
    console.log('ℹ️  Turma já existe: 6º Ano A');
    return;
  }

  await query(
    `INSERT INTO turmas (tenant_id, nome, ano_letivo, turno, capacidade, ativa)
     VALUES ($1, $2, $3, $4, $5, true)`,
    [tenantId, '6º Ano A', 2026, 'manha', 35]
  );
  console.log('✅ Turma 6º Ano A criada');
}

async function seed() {
  try {
    console.log('🌱 Iniciando seed do banco de dados...');

    // 1. Perfis (RBAC)
    const perfis = [
      { nome: 'master', descricao: 'Desenvolvedor/Master — acesso global a todas as escolas' },
      { nome: 'admin', descricao: 'Administrador/Diretor da escola' },
      { nome: 'coordenador', descricao: 'Coordenador pedagógico' },
      { nome: 'professor', descricao: 'Professor da escola' },
      { nome: 'aluno', descricao: 'Aluno matriculado' },
      { nome: 'responsavel', descricao: 'Pai/responsável legal' },
      { nome: 'secretaria', descricao: 'Funcionário da secretaria' },
    ];

    for (const p of perfis) {
      await query(
        `INSERT INTO perfis (nome, descricao) VALUES ($1, $2)
         ON CONFLICT (nome) DO NOTHING`,
        [p.nome, p.descricao]
      );
    }
    console.log('✅ Perfis garantidos');

    // 2. Escola de exemplo
    const escolaId = await garantirEscola();

    // 3. Admin da escola
    const adminId = await garantirUsuario({
      nome: 'Administrador',
      email: 'admin@escolamodelo.edu.br',
      senha: 'Admin@123',
      tenantId: escolaId,
    });
    await garantirPerfilUsuario(adminId, 'admin', escolaId);

    // 4. Turma de exemplo
    await garantirTurma(escolaId);

    // 5. Usuário MASTER (acesso global, sem tenant)
    const masterId = await garantirUsuario({
      nome: 'Desenvolvedor Master',
      email: 'master@escolavirtual.com',
      senha: 'Master@123',
      tenantId: null,
    });
    await garantirPerfilUsuario(masterId, 'master', null);

    console.log('\n🎉 Seed concluído com sucesso!');
    console.log('\n📋 Credenciais de teste:');
    console.log('   === MASTER (Desenvolvedor) ===');
    console.log('   E-mail: master@escolavirtual.com');
    console.log('   Senha:  Master@123');
    console.log('');
    console.log('   === Admin da Escola ===');
    console.log('   E-mail: admin@escolamodelo.edu.br');
    console.log('   Senha:  Admin@123');
    console.log(`   Tenant ID: ${escolaId}`);

    await pool.end();
    process.exit(0);
  } catch (err) {
    console.error('❌ Erro no seed:', err.message);
    await pool.end().catch(() => {});
    process.exit(1);
  }
}

seed();
