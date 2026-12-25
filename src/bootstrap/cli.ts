import { fetchPatients } from '../infrastructure/demomed/http-gateway';
import { analyze } from '../domain/assessment/scoring';
import { formatAlerts } from '../domain/assessment/alerts';

const path = 'assessment-results.json';
const key = process.env.DEMO_MED_API_KEY?.trim() ?? '';
const command = process.argv[2];
try {
  if (command === 'analyze') {
    const result = analyze(await fetchPatients(key));
    await Bun.write(path, formatAlerts(result.alerts));
    console.log(`Analyzed ${result.scores.length} patients. Wrote ${path}.`);
    console.log(JSON.stringify(result.alerts, null, 2));
  } else {
    console.error('Usage: bun run assessment analyze');
    process.exitCode = 1;
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Assessment failed');
  process.exitCode = 1;
}
