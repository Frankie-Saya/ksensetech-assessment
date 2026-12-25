import { Hono } from 'hono';
import { serveStatic } from 'hono/bun';
import { analyze } from './scoring';
import { fetchPatients } from './client';

export const app = new Hono();
let pendingAnalysis: ReturnType<typeof loadAnalysis> | undefined;
async function loadAnalysis(key: string) {
  return analyze(await fetchPatients(key));
}
app.post('/api/refresh', async c => {
  const key = process.env.DEMO_MED_API_KEY?.trim();
  if (!key) return c.json({ error: 'Configure DEMO_MED_API_KEY to load assessment data.' }, 400);
  try {
    // Share an active retrieval across simultaneous dashboard requests.
    pendingAnalysis ??= loadAnalysis(key).finally(() => { pendingAnalysis = undefined; });
    return c.json(await pendingAnalysis);
  } catch (error) {
    return c.json({ error: error instanceof Error ? error.message : 'Unable to load patients' }, 502);
  }
});
app.all('/api/*', c => c.json({ error: 'Not found' }, 404));
app.use('/*', serveStatic({ root: './dist' }));

if (import.meta.main) {
  const port = Number(process.env.PORT || 3000);
  Bun.serve({ port, hostname: '0.0.0.0', fetch: app.fetch, idleTimeout: 120 });
  console.log(`DemoMed listening on port ${port}`);
}
