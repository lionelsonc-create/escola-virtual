const { pool } = require('./connection');
const fs = require('fs');
const path = require('path');

/**
 * Localiza o schema.sql tanto no ambiente local (backend/src/db -> raiz)
 * quanto dentro do container (src/db -> /app).
 */
function localizarSchema() {
  const candidatos = [
    process.env.SCHEMA_PATH,
    path.resolve(__dirname, '../../schema.sql'), // container: /app/src/db -> /app
    path.resolve(__dirname, '../../../schema.sql'), // local: backend/src/db -> raiz
    path.resolve(process.cwd(), 'schema.sql'),
    '/app/schema.sql',
    '/schema.sql',
  ].filter(Boolean);

  for (const candidato of candidatos) {
    if (fs.existsSync(candidato)) return candidato;
  }

  throw new Error(
    `schema.sql não encontrado. Caminhos testados: ${candidatos.join(', ')}`
  );
}

async function migrar() {
  try {
    const schemaPath = localizarSchema();
    const sql = fs.readFileSync(schemaPath, 'utf8');

    console.log(`🔧 Aplicando schema (${schemaPath})...`);

    // O driver pg usa o protocolo "simple query" quando não há parâmetros,
    // permitindo executar o arquivo inteiro de uma vez (e com idempotência).
    await pool.query(sql);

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
