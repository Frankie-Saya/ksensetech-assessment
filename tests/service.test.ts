import { expect, test } from 'bun:test';
import { AssessmentService } from '../src/app/service';
import type { Alerts } from '../src/domain/scoring';

function fixture() {
  const sent: Alerts[] = [];
  const gateway = {
    listPatients: async () => [
      { patient_id: 'A', blood_pressure: '140/90', temperature: 99.6, age: 40 },
    ],
    submit: async (alerts: Alerts) => {
      sent.push(alerts);
      return { success: true };
    },
  };
  return { gateway, sent };
}

test('reviewing and declining approval never submits', async () => {
  const { gateway, sent } = fixture();
  const service = new AssessmentService(
    gateway,
    () => 0,
    () => 'review',
  );
  const review = await service.review();
  expect(sent).toHaveLength(0);
  await expect(service.submit(review.reviewId, false)).rejects.toThrow('Explicit approval');
  await expect(service.submit(review.reviewId, 'true')).rejects.toThrow('Explicit approval');
  expect(sent).toHaveLength(0);
  await expect(service.submit(review.reviewId, true)).resolves.toEqual({ success: true });
  expect(sent).toEqual([review.alerts]);
  await expect(service.submit(review.reviewId, true)).rejects.toThrow('already');
  expect(sent).toHaveLength(1);
});

test('expired and unknown reviews cannot be submitted', async () => {
  const { gateway, sent } = fixture();
  let time = 0;
  const service = new AssessmentService(
    gateway,
    () => time,
    () => 'review',
  );
  const review = await service.review();
  time = 15 * 60_000;
  await expect(service.submit(review.reviewId, true)).rejects.toThrow('expired');
  await expect(service.submit('unknown', true)).rejects.toThrow('not found');
  expect(sent).toHaveLength(0);
});

test('a failed or concurrent send cannot trigger another attempt', async () => {
  const { gateway } = fixture();
  let calls = 0;
  gateway.submit = async () => {
    calls++;
    throw new Error('connection lost');
  };
  const service = new AssessmentService(
    gateway,
    () => 0,
    () => 'review',
  );
  const review = await service.review();
  const results = await Promise.allSettled([
    service.submit(review.reviewId, true),
    service.submit(review.reviewId, true),
  ]);
  expect(results.map((r) => r.status)).toEqual(['rejected', 'rejected']);
  expect(calls).toBe(1);
});

test('concurrent reviews share a retrieval and a snapshot', async () => {
  const { gateway, sent } = fixture();
  let reads = 0;
  const list = gateway.listPatients;
  gateway.listPatients = async () => {
    reads++;
    return list();
  };
  const service = new AssessmentService(
    gateway,
    () => 0,
    () => 'review',
  );
  const [a, b] = await Promise.all([service.review(), service.review()]);
  expect(a.reviewId).toBe(b.reviewId);
  expect(reads).toBe(1);
  expect(sent).toHaveLength(0);
});

test('a failed validation prevents submission even with approval', async () => {
  const { gateway, sent } = fixture();
  gateway.listPatients = async () => [];
  const service = new AssessmentService(
    gateway,
    () => 0,
    () => 'review',
  );
  const review = await service.review();
  expect(review.validation.passed).toBe(false);
  await expect(service.submit(review.reviewId, true)).rejects.toThrow('checks failed');
  expect(sent).toHaveLength(0);
});
