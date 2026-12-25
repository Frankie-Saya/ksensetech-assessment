import { describe, expect, test } from 'bun:test';
import {
  ageRisk,
  analyze,
  bloodPressure,
  scorePatient,
  temperatureRisk,
} from '../../../src/domain/assessment/scoring';

describe('blood pressure', () => {
  test.each([
    ['119/79', 0],
    ['120/79', 1],
    ['129/79', 1],
    ['130/79', 2],
    ['139/79', 2],
    ['140/79', 3],
    ['110/80', 2],
    ['110/89', 2],
    ['110/90', 3],
    ['125/85', 2],
    ['135/92', 3],
    ['145/82', 3],
    [' 120 / 75 ', 1],
  ])('%s scores %s', (value, expected) => expect(bloodPressure(value)).toBe(expected));
  test.each(['150/', '/90', 'INVALID', 'N/A', '', null, undefined, '120/no', '120/80/90'])(
    'rejects %s',
    (value) => {
      expect(bloodPressure(value)).toBeNull();
    },
  );
});

describe('temperature and age', () => {
  test.each([
    [98.6, 0],
    [99.5, 0],
    [99.6, 1],
    [100.9, 1],
    [101, 2],
    ['101.2', 2],
  ])('temperature %s scores %s', (v, n) => expect(temperatureRisk(v)).toBe(n));
  test.each([
    [39, 0],
    [40, 1],
    [65, 1],
    [66, 2],
    ['45', 1],
  ])('age %s scores %s', (v, n) => expect(ageRisk(v)).toBe(n));
  test.each([
    null,
    undefined,
    '',
    ' ',
    'TEMP_ERROR',
    'invalid',
    'fifty-three',
    'unknown',
    NaN,
    Infinity,
  ])('rejects %s', (v) => {
    expect(temperatureRisk(v)).toBeNull();
    expect(ageRisk(v)).toBeNull();
  });
});

test('invalid values score zero and are reported; other fields still contribute', () => {
  const score = scorePatient({
    patient_id: 'A',
    blood_pressure: '150/',
    temperature: 'TEMP_ERROR',
    age: 'unknown',
  });
  expect(score).toEqual({
    id: 'A',
    bp: 0,
    temperature: 0,
    age: 0,
    total: 0,
    fever: false,
    issues: ['blood_pressure', 'temperature', 'age'],
  });
  expect(
    scorePatient({ patient_id: 'B', blood_pressure: '140/90', temperature: null, age: 40 }).total,
  ).toBe(4);
});

test('alert thresholds and sorted IDs', () => {
  const result = analyze([
    { patient_id: 'B', blood_pressure: '130/85', temperature: 99.6, age: 40 },
    { patient_id: 'A', blood_pressure: '140/90', temperature: 98.6, age: 65 },
    { patient_id: 'C', blood_pressure: null, temperature: 101, age: 30 },
  ]);
  expect(result.alerts).toEqual({
    high_risk_patients: ['A', 'B'],
    fever_patients: ['B', 'C'],
    data_quality_issues: ['C'],
  });
});

test('missing and duplicate IDs fail the analysis', () => {
  expect(() => analyze([{}])).toThrow('patient_id');
  expect(() => analyze([{ patient_id: 'A' }, { patient_id: ' A ' }])).toThrow('Duplicate');
});
