import { expect, test } from 'bun:test';
import { formatAlerts } from '../../../src/domain/assessment/alerts';
import { analyze } from '../../../src/domain/assessment/scoring';

test('exports the exact three alert lists for manual review', () => {
  const { alerts } = analyze([
    { patient_id: 'A', blood_pressure: '140/90', temperature: 99.6, age: 40 },
    { patient_id: 'B', blood_pressure: null, temperature: 'invalid', age: 25 },
  ]);
  expect(JSON.parse(formatAlerts(alerts))).toEqual({
    high_risk_patients: ['A'],
    fever_patients: ['A'],
    data_quality_issues: ['B'],
  });
});

test('exports required empty arrays when no alerts match', () => {
  expect(JSON.parse(formatAlerts(analyze([]).alerts))).toEqual({
    high_risk_patients: [],
    fever_patients: [],
    data_quality_issues: [],
  });
});
