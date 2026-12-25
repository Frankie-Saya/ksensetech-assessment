import { expect, test } from 'bun:test';
import { AssessmentService } from '../../../src/application/assessment/service';
import { createApp } from '../../../src/interfaces/http/app';

test('HTTP submission requires explicit approval of a server-side review', async () => {
  let sends = 0;
  const app = createApp(
    new AssessmentService(
      {
        listPatients: async () => [
          { patient_id: 'A', blood_pressure: '140/90', temperature: 99.6, age: 40 },
        ],
        submit: async () => {
          sends++;
          return { success: true };
        },
      },
      () => 0,
      () => 'review',
    ),
  );
  const response = await app.request('/api/refresh');
  const review = (await response.json()) as { reviewId: string };
  expect(sends).toBe(0);
  const request = (body: unknown) =>
    app.request('/api/submissions', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
  expect((await request({ reviewId: review.reviewId, approved: false })).status).toBe(400);
  expect(sends).toBe(0);
  expect((await request({ reviewId: review.reviewId, approved: true })).status).toBe(200);
  expect((await request({ reviewId: review.reviewId, approved: true })).status).toBe(409);
  expect(sends).toBe(1);
});
