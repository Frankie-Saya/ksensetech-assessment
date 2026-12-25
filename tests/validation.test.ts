import { expect, test } from 'bun:test';
import { analyze } from '../src/domain/scoring';
import { validateSubmission } from '../src/domain/validation';

function analysis() {
  return analyze([
    { patient_id: 'A', blood_pressure: '140/90', temperature: 99.6, age: 40 },
    { patient_id: 'B', blood_pressure: null, temperature: 98.6, age: 30 },
  ]);
}

test('valid payload passes all checks, including flagged data', () => {
  const result = validateSubmission(analysis());
  expect(result.passed).toBe(true);
  expect(result.checks.every((check) => check.passed)).toBe(true);
});

test('empty retrieval fails validation', () => {
  expect(validateSubmission(analyze([])).passed).toBe(false);
});

test('incorrect or duplicate alert IDs fail validation', () => {
  for (const field of ['high_risk_patients', 'fever_patients', 'data_quality_issues'] as const) {
    const result = analysis();
    result.alerts[field].push(result.alerts[field][0]);
    expect(validateSubmission(result).passed).toBe(false);
  }
});

test('inconsistent scores and flags fail validation', () => {
  const result = analysis();
  result.scores[0].total = 0;
  result.scores[0].fever = false;
  expect(validateSubmission(result).passed).toBe(false);
  const invalid = analysis();
  invalid.scores[1].bp = 2;
  expect(validateSubmission(invalid).passed).toBe(false);
});
