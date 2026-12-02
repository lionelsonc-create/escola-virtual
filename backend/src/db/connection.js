const { Pool } = require('pg');
require('dotenv').config();

/**
 * Conexão com PostgreSQL.
 * Suporte a variáveis de ambiente:
 *   DATABASE_URL (preferencial, ex: Render/Supabase)
 *   PGHOST, PGPORT, PGUSER, PGPASSWORD, PGDATABASE
 */
const useDatabaseUrl = Boolean(process.env.DATABASE_URL);
const isLocalDb =
  !useDatabaseUrl ||
  /@(localhost|127\.0\.0\.1|postgres)(:|\/)/i.test(process.env.DATABASE_URL);

const poolConfig = useDatabaseUrl
  ? {
      connectionString: process.env.DATABASE_URL,
      ssl:
        isLocalDb && process.env.PGSSL !== 'true'
          ? false
          : { rejectUnauthorized: false },
    }
  : {
      host: process.env.PGHOST || 'localhost',
      port: Number(process.env.PGPORT) || 5432,
      user: process.env.PGUSER || 'postgres',
      password: process.env.PGPASSWORD || 'postgres',
      database: process.env.PGDATABASE || 'escola_virtual',
      ssl: process.env.PGSSL === 'true' ? { rejectUnauthorized: false } : false,
    };

const pool = new Pool({
  ...poolConfig,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

pool.on('connect', () => {
  // console.log('✅ Conectado ao PostgreSQL');
});

pool.on('error', (err) => {
  console.error('❌ Erro inesperado no pool do PostgreSQL:', err);
  process.exit(-1);
});

/**
 * Executa uma query com parâmetros (prevenção de SQL injection)
 */
async function query(text, params = []) {
  const start = Date.now();
  try {
    const res = await pool.query(text, params);
    const duration = Date.now() - start;
    // console.log('Executed query', { text: text.substring(0, 60), duration, rows: res.rowCount });
    return res;
  } catch (err) {
    console.error('❌ Erro na query:', err.message);
    throw err;
  }
}

/**
 * Obtém um client do pool para transações
 */
async function getClient() {
  return await pool.connect();
}

module.exports = {
  query,
  getClient,
  pool,
};
