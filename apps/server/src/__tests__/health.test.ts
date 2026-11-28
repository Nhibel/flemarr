import { describe, it, expect, afterEach, vi } from 'vitest';
import { Hono } from 'hono';
import { healthRoute } from '../routes/health.js';

const app = new Hono();
app.route('/api', healthRoute);

describe('GET /api/health', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('returns ok with the image version', async () => {
    vi.stubEnv('APP_VERSION', '0.1.6');
    const res = await app.request('/api/health');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok', version: '0.1.6' });
  });

  it('says dev outside a release image', async () => {
    vi.stubEnv('APP_VERSION', undefined);
    const res = await app.request('/api/health');
    expect(await res.json()).toEqual({ status: 'ok', version: 'dev' });
  });
});
