export type Field = 'blood_pressure' | 'temperature' | 'age';
export type Score = {
  id: string;
  bp: number;
  temperature: number;
  age: number;
  total: number;
  fever: boolean;
  issues: Field[];
};

export function numeric(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) && value >= 0 ? value : null;
  if (typeof value !== 'string' || !/^\d+(?:\.\d+)?$/.test(value.trim())) return null;
  const n = Number(value.trim());
  return Number.isFinite(n) ? n : null;
}

export function bloodPressure(value: unknown): number | null {
  if (typeof value !== 'string') return null;
  const parts = value.trim().split('/');
  if (parts.length !== 2) return null;
  const systolic = numeric(parts[0]);
  const diastolic = numeric(parts[1]);
  if (systolic === null || diastolic === null || systolic === 0 || diastolic === 0) return null;
  if (systolic >= 140 || diastolic >= 90) return 3;
  if (systolic >= 130 || diastolic >= 80) return 2;
  if (systolic >= 120) return 1;
  return 0;
}

export function temperatureRisk(value: unknown): number | null {
  const n = numeric(value);
  if (n === null) return null;
  return n >= 101 ? 2 : n >= 99.6 ? 1 : 0;
}

export function ageRisk(value: unknown): number | null {
  const n = numeric(value);
  if (n === null) return null;
  return n > 65 ? 2 : n >= 40 ? 1 : 0;
}

export function scorePatient(patient: Record<string, unknown>): Score {
  const bp = bloodPressure(patient.blood_pressure);
  const temp = temperatureRisk(patient.temperature);
  const age = ageRisk(patient.age);
  const issues: Field[] = [];
  if (bp === null) issues.push('blood_pressure');
  if (temp === null) issues.push('temperature');
  if (age === null) issues.push('age');
  const id = patient.patient_id;
  if (typeof id !== 'string' || !id.trim())
    throw new Error('Patient is missing a valid patient_id');
  return {
    id: id.trim(),
    bp: bp ?? 0,
    temperature: temp ?? 0,
    age: age ?? 0,
    total: (bp ?? 0) + (temp ?? 0) + (age ?? 0),
    fever: temp !== null && temp > 0,
    issues,
  };
}

export function analyze(patients: Record<string, unknown>[]) {
  const seen = new Set<string>();
  const scores = patients.map((patient) => {
    const score = scorePatient(patient);
    if (seen.has(score.id)) throw new Error(`Duplicate patient ID: ${score.id}`);
    seen.add(score.id);
    return score;
  });
  const ids = (predicate: (score: Score) => boolean) =>
    scores
      .filter(predicate)
      .map((s) => s.id)
      .sort();
  return {
    scores,
    alerts: {
      high_risk_patients: ids((s) => s.total >= 4),
      fever_patients: ids((s) => s.fever),
      data_quality_issues: ids((s) => s.issues.length > 0),
    },
  };
}

export type Analysis = ReturnType<typeof analyze>;
export type Alerts = Analysis['alerts'];
