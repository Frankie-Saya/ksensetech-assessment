import { Hono } from 'hono';
import { serveStatic } from 'hono/bun';
import { AssessmentService, ReviewError } from '../../application/assessment/service';

export function createApp(service: AssessmentService) {
  const app = new Hono();

  app.get('/api/refresh', async (c) => {
    try {
      return c.json(await service.review());
    } catch (error) {
      return c.json(
        { error: error instanceof Error ? error.message : 'Unable to load patients' },
        502,
      );
    }
  });

  app.post('/api/submissions', async (c) => {
    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'A JSON request is required.' }, 400);
    }
    if (
      typeof body !== 'object' ||
      body === null ||
      !('reviewId' in body) ||
      !('approved' in body)
    ) {
      return c.json({ error: 'Explicit approval and a review ID are required.' }, 400);
    }
    try {
      return c.json(await service.submit(body.reviewId, body.approved));
    } catch (error) {
      if (error instanceof ReviewError) return c.json({ error: error.message }, error.status);
      return c.json({ error: 'Submission could not be completed.' }, 502);
    }
  });

  app.all('/api/*', (c) => c.json({ error: 'Not found' }, 404));
  app.use('/*', serveStatic({ root: './dist' }));
  return app;
}
