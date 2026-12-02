import assert from 'node:assert/strict';
import { after, describe, it } from 'node:test';
import { sequelize } from '../../src/config/database.config';
import { api } from '../helpers/http';

after(() => sequelize.close());

describe('health and docs', () => {
  it('GET /api/v1/health reports the API and database as up', async () => {
    const res = await api().get('/api/v1/health').expect(200);
    assert.equal(res.body.data.api, 'up');
    assert.equal(res.body.data.database, 'up');
  });

  it('routes exist only under the version prefix', async () => {
    await api().get('/health').expect(404);
    await api().get('/api/health').expect(404);
  });

  it('unknown routes answer with the error envelope', async () => {
    const res = await api().get('/api/v1/nope').expect(404);
    assert.equal(res.body.status, 404);
    assert.equal(typeof res.body.message, 'string');
  });

  it('serves one Swagger UI whose spec uses the /api/v1 server', async () => {
    await api().get('/api-docs/').expect(200);
    const res = await api().get('/api-docs.json').expect(200);
    assert.equal(res.body.servers[0].url, '/api/v1');
    assert.ok(res.body.paths['/health']);
  });
});
