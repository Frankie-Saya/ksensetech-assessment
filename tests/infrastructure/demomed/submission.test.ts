import { expect, test } from 'bun:test';
import { createDemoMedGateway } from '../../../src/infrastructure/demomed/http-gateway';

test('approved gateway submission makes one request with the required payload', async () => {
  const calls: { url: string; init?: RequestInit }[] = [];
  const gateway = createDemoMedGateway('test', {
    fetcher: async (url, init) => {
      calls.push({ url, init });
      return Response.json({ success: true });
    },
  });
  const alerts = { high_risk_patients: ['A'], fever_patients: [], data_quality_issues: [] };
  expect(await gateway.submit(alerts)).toEqual({ success: true });
  expect(calls).toHaveLength(1);
  expect(calls[0].url).toEndWith('/submit-assessment');
  expect(calls[0].init?.method).toBe('POST');
  expect(JSON.parse(String(calls[0].init?.body))).toEqual(alerts);
});

test('gateway does not retry failed submissions', async () => {
  let calls = 0;
  const gateway = createDemoMedGateway('test', {
    fetcher: async () => {
      calls++;
      return new Response('', { status: 503 });
    },
  });
  await expect(
    gateway.submit({ high_risk_patients: [], fever_patients: [], data_quality_issues: [] }),
  ).rejects.toThrow('503');
  expect(calls).toBe(1);
});
