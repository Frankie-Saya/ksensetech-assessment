import type { Alerts } from './scoring';

// Export only the three fields required for manual submission.
export function formatAlerts(alerts: Alerts): string {
  return (
    JSON.stringify(
      {
        high_risk_patients: alerts.high_risk_patients,
        fever_patients: alerts.fever_patients,
        data_quality_issues: alerts.data_quality_issues,
      },
      null,
      2,
    ) + '\n'
  );
}
