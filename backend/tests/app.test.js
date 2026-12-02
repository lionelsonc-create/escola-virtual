const request = require('supertest');

jest.mock('../src/db/connection', () => ({
  query: jest.fn(async (sql) => {
    if (sql === 'SELECT 1') return { rows: [{ '?column?': 1 }], rowCount: 1 };
    return { rows: [], rowCount: 0 };
  }),
  getClient: jest.fn(),
  pool: { end: jest.fn() },
}));

const app = require('../src/server');
const { gerarToken, verificarToken } = require('../src/middleware/auth');

describe('Escola Virtual Backend', () => {
  test('GET /health retorna status ok quando banco responde', async () => {
    const res = await request(app).get('/health');
    expect(res.statusCode).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.banco).toBe('conectado');
  });

  test('GET /rota-inexistente retorna 404', async () => {
    const res = await request(app).get('/rota-que-nao-existe');
    expect(res.statusCode).toBe(404);
    expect(res.body.erro).toBe('Rota não encontrada');
  });

  test('Rotas protegidas exigem token Bearer', async () => {
    const res = await request(app).get('/me');
    expect(res.statusCode).toBe(401);
    expect(res.body.erro).toBe('Token não fornecido');
  });

  test('gerarToken e verificarToken preservam tenant_id e perfil', () => {
    const token = gerarToken({
      id: 'user-123',
      tenant_id: 'escola-abc',
      perfil: 'professor',
      email: 'prof@escola.edu.br',
    });

    const resultado = verificarToken(token);
    expect(resultado.valido).toBe(true);
    expect(resultado.payload.sub).toBe('user-123');
    expect(resultado.payload.tenant_id).toBe('escola-abc');
    expect(resultado.payload.role).toBe('professor');
  });
});
