import { Hono } from 'hono';
import type { HealthResponse } from '@shared/health.js';

export const healthRoute = new Hono();

healthRoute.get('/health', (c) => {
  // The release workflow passes the tag to the image (Dockerfile, APP_VERSION).
  const body: HealthResponse = { status: 'ok', version: process.env['APP_VERSION'] ?? 'dev' };
  return c.json(body);
});
