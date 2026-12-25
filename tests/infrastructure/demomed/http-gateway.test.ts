import { expect, test } from 'bun:test';
import { fetchPatients } from '../../../src/infrastructure/demomed/http-gateway';
import { analyze } from '../../../src/domain/assessment/scoring';

test('follows pagination and retries 429 and 503 with bounded delays', async () => {
  const calls: string[] = [];
  const waits: number[] = [];
  const fetcher = async (input: RequestInfo | URL) => {
    const url = String(input);
    calls.push(url);
    if (calls.length === 1)
      return new Response('', { status: 429, headers: { 'retry-after': '2' } });
    if (calls.length === 2) return new Response('', { status: 503 });
    const page = Number(new URL(url).searchParams.get('page'));
    return Response.json({
      data: [{ patient_id: `P${page}` }],
      pagination: { hasNext: page === 1 },
    });
  };
  const rows = await fetchPatients('test', {
    fetcher,
    sleep: async (ms) => {
      waits.push(ms);
    },
  });
  expect(rows).toEqual([{ patient_id: 'P1' }, { patient_id: 'P2' }]);
  expect(calls).toHaveLength(4);
  expect(waits).toEqual([2000, 1000, 2000]);
});

test('accepts a patients envelope and totalPages', async () => {
  const fetcher = async (input: RequestInfo | URL) => {
    const page = Number(new URL(String(input)).searchParams.get('page'));
    return Response.json({ patients: [{ patient_id: `P${page}` }], pagination: { totalPages: 2 } });
  };
  expect(await fetchPatients('test', { fetcher, sleep: async () => {} })).toHaveLength(2);
});

test('does not retry permanent failures or accept malformed envelopes', async () => {
  let calls = 0;
  const fetcher = async () => {
    calls++;
    return new Response('', { status: 400 });
  };
  await expect(fetchPatients('test', { fetcher })).rejects.toThrow('HTTP 400');
  expect(calls).toBe(1);
  await expect(
    fetchPatients('test', { fetcher: async () => Response.json({ data: 'bad' }) }),
  ).rejects.toThrow('Unexpected');
});

test('stops after four attempts on server errors', async () => {
  let calls = 0;
  const fetcher = async () => {
    calls++;
    return new Response('', { status: 500 });
  };
  await expect(fetchPatients('test', { fetcher, sleep: async () => {} })).rejects.toThrow(
    'HTTP 500',
  );
  expect(calls).toBe(4);
});

test('retrieves patient pages using GET only', async () => {
  const fetcher = async (_url: string, init?: RequestInit) => {
    expect(init?.method).toBe('GET');
    return Response.json({ data: [], pagination: { hasNext: false } });
  };
  await fetchPatients('test', { fetcher });
});

test('recovers from network errors, 500s and invalid JSON', async () => {
  let calls = 0;
  const waits: number[] = [];
  const fetcher = async () => {
    calls++;
    if (calls === 1) throw new Error('timeout');
    if (calls === 2) return new Response('', { status: 500 });
    if (calls === 3) return new Response('{broken');
    return Response.json({ data: [], pagination: { hasNext: false } });
  };
  expect(
    await fetchPatients('test', {
      fetcher,
      sleep: async (ms) => {
        waits.push(ms);
      },
    }),
  ).toEqual([]);
  expect(waits).toEqual([500, 1000, 2000]);
});

test('handles nested records, alternate field names and missing values', async () => {
  const fetcher = async () =>
    Response.json({
      data: {
        patients: [
          {
            patient: {
              patientId: 'A',
              bloodPressure: { systolic: 140, diastolic: 90 },
              temperature_f: '99.6',
              age: '40',
            },
          },
          { patient_id: 'B', blood_pressure: { systolic: 120 }, temperature: 'invalid' },
        ],
        pagination: { page: '1', totalPages: '1', total: '2' },
      },
    });
  const result = analyze(await fetchPatients('test', { fetcher }));
  expect(result.alerts).toEqual({
    high_risk_patients: ['A'],
    fever_patients: ['A'],
    data_quality_issues: ['B'],
  });
  expect(result.scores[1].total).toBe(0);
});

test('continues until an empty page when pagination metadata is absent', async () => {
  const fetcher = async (url: string) => {
    const page = Number(new URL(url).searchParams.get('page'));
    return Response.json(page <= 2 ? [{ patient_id: `P${page}` }] : []);
  };
  expect(await fetchPatients('test', { fetcher, sleep: async () => {} })).toHaveLength(2);
});

test('rejects inconsistent pagination and incomplete counts', async () => {
  const fetcher = async () =>
    Response.json({ data: [{ patient_id: 'A' }], pagination: { hasNext: false, total: 2 } });
  await expect(fetchPatients('test', { fetcher })).rejects.toThrow('count');
  const empty = async () => Response.json({ data: [], pagination: { hasNext: true } });
  await expect(fetchPatients('test', { fetcher: empty })).rejects.toThrow('Empty page');
});

test('uses rate-limit backoff and stops if Retry-After exceeds the wait budget', async () => {
  let calls = 0;
  const waits: number[] = [];
  const fetcher = async () =>
    ++calls === 1
      ? new Response('', { status: 429 })
      : Response.json({ data: [], pagination: { hasNext: false } });
  await fetchPatients('test', {
    fetcher,
    sleep: async (ms) => {
      waits.push(ms);
    },
  });
  expect(waits).toEqual([5000]);
  const longWait = async () => new Response('', { status: 429, headers: { 'retry-after': '60' } });
  await expect(fetchPatients('test', { fetcher: longWait })).rejects.toThrow('retry delay');
});
