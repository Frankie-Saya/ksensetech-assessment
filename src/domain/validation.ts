import type { Analysis, Field } from './scoring';

export type Validation = {
  passed: boolean;
  checks: { label: string; passed: boolean }[];
};

const fields: Field[] = ['blood_pressure', 'temperature', 'age'];

function sameIds(actual: string[], expected: string[]): boolean {
  if (!Array.isArray(actual) || actual.some((id) => typeof id !== 'string')) return false;
  const sorted = [...actual].sort();
  return sorted.length === expected.length && sorted.every((id, index) => id === expected[index]);
}

// Validate the actual reviewed payload against its score snapshot before sending.
export function validateSubmission({ scores, alerts }: Analysis): Validation {
  const ids = scores.map((score) => score.id);
  const validIds = ids.every((id) => typeof id === 'string' && id.length > 0 && id === id.trim());
  const validScores = scores.every((score) => {
    const inRange = (n: number, max: number) => Number.isInteger(n) && n >= 0 && n <= max;
    return (
      inRange(score.bp, 3) &&
      inRange(score.temperature, 2) &&
      inRange(score.age, 2) &&
      Array.isArray(score.issues) &&
      new Set(score.issues).size === score.issues.length &&
      score.issues.every((field) => fields.includes(field)) &&
      (!score.issues.includes('blood_pressure') || score.bp === 0) &&
      (!score.issues.includes('temperature') || score.temperature === 0) &&
      (!score.issues.includes('age') || score.age === 0)
    );
  });
  const expected = (matches: (score: Analysis['scores'][number]) => boolean) =>
    scores
      .filter(matches)
      .map((score) => score.id)
      .sort();
  const checks = [
    { label: 'Patient records are present', passed: scores.length > 0 },
    {
      label: 'Patient IDs are valid and unique',
      passed: validIds && new Set(ids).size === ids.length,
    },
    { label: 'Score ranges and data-quality flags are valid', passed: validScores },
    {
      label: 'Risk totals and fever flags match component scores',
      passed: scores.every(
        (score) =>
          score.total === score.bp + score.temperature + score.age &&
          score.fever === score.temperature > 0,
      ),
    },
    {
      label: 'High-risk list matches scores ≥ 4',
      passed: sameIds(
        alerts.high_risk_patients,
        expected((score) => score.total >= 4),
      ),
    },
    {
      label: 'Fever list matches temperature scores',
      passed: sameIds(
        alerts.fever_patients,
        expected((score) => score.fever),
      ),
    },
    {
      label: 'Data-quality list matches flagged records',
      passed: sameIds(
        alerts.data_quality_issues,
        expected((score) => Array.isArray(score.issues) && score.issues.length > 0),
      ),
    },
  ];
  return { passed: checks.every((check) => check.passed), checks };
}
