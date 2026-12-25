import { fetchPatients, submitAlerts } from './client';
import { analyze, type Alerts } from './scoring';

const path = 'assessment-results.json';
const key = process.env.DEMO_MED_API_KEY?.trim() ?? '';
const command = process.argv[2];
try {
  if (command === 'analyze') {
    const result = analyze(await fetchPatients(key));
    await Bun.write(path, JSON.stringify(result.alerts, null, 2) + '\n');
    console.log(`Analyzed ${result.scores.length} patients. Wrote ${path}.`);
    console.log(JSON.stringify(result.alerts, null, 2));
  } else if (command === 'submit' && process.argv.includes('--confirm')) {
    const alerts = await Bun.file(path).json() as Alerts;
    for (const field of ['high_risk_patients', 'fever_patients', 'data_quality_issues'] as const) {
      if (!Array.isArray(alerts[field]) || !alerts[field].every(id => typeof id === 'string')) {
        throw new Error(`Invalid ${field} in ${path}`);
      }
    }
    console.log(JSON.stringify(await submitAlerts(key, alerts), null, 2));
  } else {
    console.error('Usage: bun run assessment analyze | bun run assessment submit --confirm');
    process.exitCode = 1;
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Assessment failed');
  process.exitCode = 1;
}
