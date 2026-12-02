const bcrypt = require('bcryptjs');
const { query } = require('./connection');

async function seed() {
  try {
    console.log('🌱 Iniciando seed do banco de dados...');

    // 1. Inserir perfis (se ainda não existirem)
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
    console.log('✅ Perfis inseridos');

    // 2. Inserir uma escola de exemplo
    const escolaRes = await query(
      `INSERT INTO escolas (nome, nome_fantasia, cnpj, email, telefone, cidade, uf, plano, ativo)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, true)
       RETURNING id, nome`,
      [
        'Escola Modelo Virtual',
        'Escola Modelo',
        '12.345.678/0001-90',
        'contato@escolamodelo.edu.br',
        '(11) 3333-4444',
        'São Paulo',
        'SP',
        'premium',
      ]
    );
    const escolaId = escolaRes.rows[0].id;
    console.log(`✅ Escola criada: ${escolaRes.rows[0].nome} (${escolaId})`);

    // 3. Inserir usuário admin da escola
    const senhaHash = await bcrypt.hash('Admin@123', 12);
    const adminRes = await query(
      `INSERT INTO usuarios (nome, email, senha_hash, tenant_id, ativo)
       VALUES ($1, $2, $3, $4, true)
       RETURNING id, nome, email, tenant_id`,
      ['Administrador', 'admin@escolamodelo.edu.br', senhaHash, escolaId]
    );
    const adminId = adminRes.rows[0].id;

    // Vincular admin ao perfil admin
    const perfilAdmin = await query(
      "SELECT id FROM perfis WHERE nome = 'admin' LIMIT 1"
    );
    await query(
      `INSERT INTO usuario_perfis (usuario_id, perfil_id, tenant_id, ativo)
       VALUES ($1, $2, $3, true)`,
      [adminId, perfilAdmin.rows[0].id, escolaId]
    );
    console.log(`✅ Usuário admin criado: admin@escolamodelo.edu.br / Admin@123`);

    // 4. Inserir uma turma de exemplo
    await query(
      `INSERT INTO turmas (tenant_id, nome, ano_letivo, turno, capacidade, ativa)
       VALUES ($1, $2, $3, $4, $5, true)`,
      [escolaId, '6º Ano A', 2026, 'manha', 35]
    );
    console.log('✅ Turma 6º Ano A criada');

    // 5. Inserir usuário MASTER (desenvolvedor — acesso global)
    const senhaHashMaster = await bcrypt.hash('Master@123', 12);
    const masterRes = await query(
      `INSERT INTO usuarios (nome, email, senha_hash, tenant_id, ativo)
       VALUES ($1, $2, $3, NULL, true)
       RETURNING id, nome, email, tenant_id`,
      ['Desenvolvedor Master', 'master@escolavirtual.com', senhaHashMaster]
    );
    const masterId = masterRes.rows[0].id;

    // Vincular master ao perfil master (sem tenant_id)
    const perfilMaster = await query(
      "SELECT id FROM perfis WHERE nome = 'master' LIMIT 1"
    );
    await query(
      `INSERT INTO usuario_perfis (usuario_id, perfil_id, tenant_id, ativo)
       VALUES ($1, $2, NULL, true)`,
      [masterId, perfilMaster.rows[0].id]
    );
    console.log(`✅ Usuário MASTER criado: master@escolavirtual.com / Master@123`);

    console.log('\n🎉 Seed concluído com sucesso!');
    console.log('\n📋 Credenciais de teste:');
    console.log('   === MASTER (Desenvolvedor) ===');
    console.log('   E-mail: master@escolavirtual.com');
    console.log('   Senha:  Master@123');
    console.log('   Perfil: master');
    console.log('   Tenant ID: NULL (acesso global)');
    console.log('');
    console.log('   === Admin da Escola ===');
    console.log('   E-mail: admin@escolamodelo.edu.br');
    console.log('   Senha:  Admin@123');
    console.log('   Perfil: admin');
    console.log('   Tenant ID:', escolaId);
    console.log('\n🔗 Para fazer login como MASTER via API:');
    console.log('   POST /auth/login');
    console.log('   Body: { "email": "master@escolavirtual.com", "senha": "Master@123" }');
    console.log('\n🔗 Para fazer login como ADMIN via API:');
    console.log(`   POST /auth/login`);
    console.log(`   Body: { "email": "admin@escolamodelo.edu.br", "senha": "Admin@123", "tenant_id": "${escolaId}" }`);

    process.exit(0);
  } catch (err) {
    console.error('❌ Erro no seed:', err.message);
    process.exit(1);
  }
}

seed();
