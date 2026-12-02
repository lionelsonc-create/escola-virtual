const { query, pool } = require('./connection');
const fs = require('fs');
const path = require('path');

async function migrar() {
  try {
    const schemaPath = path.resolve(__dirname, '../../../schema.sql');
    const sql = fs.readFileSync(schemaPath, 'utf8');

    // Remove comentários de linha antes de dividir os statements por ';'
    const sqlSemComentarios = sql
      .split(/\r?\n/)
      .filter((linha) => !linha.trim().startsWith('--'))
      .join('\n');

    const statements = sqlSemComentarios
      .split(';')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    console.log(`🔧 Executando ${statements.length} statements do schema...`);

    for (const statement of statements) {
      await query(statement);
    }

    console.log('✅ Migration concluída com sucesso!');
    await pool.end();
    process.exit(0);
  } catch (err) {
    console.error('❌ Erro na migration:', err.message);
    await pool.end().catch(() => {});
    process.exit(1);
  }
}

migrar();
