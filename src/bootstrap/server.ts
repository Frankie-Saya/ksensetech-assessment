import { AssessmentService } from '../application/assessment/service';
import { createDemoMedGateway } from '../infrastructure/demomed/http-gateway';
import { createApp } from '../interfaces/http/app';

const key = process.env.DEMO_MED_API_KEY?.trim() ?? '';
const service = new AssessmentService(createDemoMedGateway(key));
export const app = createApp(service);

if (import.meta.main) {
  const port = Number(process.env.PORT || 3000);
  Bun.serve({ port, hostname: '0.0.0.0', fetch: app.fetch, idleTimeout: 120 });
  console.log(`DemoMed listening on port ${port}`);
}
