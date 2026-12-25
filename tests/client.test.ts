import { expect, test } from 'bun:test';
import { fetchPatients, submitAlerts } from '../src/client';

test('follows pagination and retries 429 and 503 with bounded delays', async () => {
  const calls: string[] = [];
  const waits: number[] = [];
  const fetcher = (async (input: RequestInfo | URL) => {
    const url = String(input); calls.push(url);
    if (calls.length === 1) return new Response('', { status: 429, headers: { 'retry-after': '2' } });
    if (calls.length === 2) return new Response('', { status: 503 });
    const page = Number(new URL(url).searchParams.get('page'));
    return Response.json({ data: [{ patient_id: `P${page}` }], pagination: { hasNext: page === 1 } });
  });
  const rows = await fetchPatients('test', { fetcher, sleep: async ms => { waits.push(ms); } });
  expect(rows).toEqual([{ patient_id: 'P1' }, { patient_id: 'P2' }]);
  expect(calls).toHaveLength(4);
  expect(waits).toEqual([2000, 1000, 2000]);
});

test('accepts a patients envelope and totalPages', async () => {
  const fetcher = (async (input: RequestInfo | URL) => {
    const page = Number(new URL(String(input)).searchParams.get('page'));
    return Response.json({ patients: [{ patient_id: `P${page}` }], pagination: { totalPages: 2 } });
  });
  expect(await fetchPatients('test', { fetcher, sleep: async () => {} })).toHaveLength(2);
});

test('does not retry permanent failures or accept malformed envelopes', async () => {
  let calls = 0;
  const fetcher = async () => { calls++; return new Response('', { status: 400 }); };
  await expect(fetchPatients('test', { fetcher })).rejects.toThrow('HTTP 400');
  expect(calls).toBe(1);
  await expect(fetchPatients('test', { fetcher: async () => Response.json({ data: 'bad' }) })).rejects.toThrow('Unexpected');
});

test('stops after four attempts on server errors', async () => {
  let calls = 0;
  const fetcher = async () => { calls++; return new Response('', { status: 500 }); };
  await expect(fetchPatients('test', { fetcher, sleep: async () => {} })).rejects.toThrow('HTTP 500');
  expect(calls).toBe(4);
});

test('submission makes exactly one request on failure', async () => {
  let calls = 0;
  const fetcher = async () => { calls++; return new Response('', { status: 503 }); };
  await expect(submitAlerts('test', { high_risk_patients: [], fever_patients: [], data_quality_issues: [] }, { fetcher })).rejects.toThrow('check attempt status');
  expect(calls).toBe(1);
});
