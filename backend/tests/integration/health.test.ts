import { sequelize } from '../../src/config/database.config';
import { api } from '../helpers/http';

afterAll(() => sequelize.close());

describe('health and docs', () => {
  it('GET /api/v1/health reports the API and database as up', async () => {
    const res = await api().get('/api/v1/health').expect(200);
    expect(res.body.data.api).toBe('up');
    expect(res.body.data.database).toBe('up');
  });

  it('routes exist only under the version prefix', async () => {
    await api().get('/health').expect(404);
    await api().get('/api/health').expect(404);
  });

  it('unknown routes answer with the error envelope', async () => {
    const res = await api().get('/api/v1/nope').expect(404);
    expect(res.body.status).toBe(404);
    expect(typeof res.body.message).toBe('string');
  });

  it('serves one Swagger UI whose spec uses the /api/v1 server', async () => {
    await api().get('/api-docs/').expect(200);
    const res = await api().get('/api-docs.json').expect(200);
    expect(res.body.servers[0].url).toBe('/api/v1');
    expect(res.body.paths['/health']).toBeTruthy();
  });
});
