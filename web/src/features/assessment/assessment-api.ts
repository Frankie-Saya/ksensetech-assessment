import type { ReviewedAnalysis } from '../../../../src/application/assessment/service';

export async function loadReview(): Promise<ReviewedAnalysis> {
  const response = await fetch('/api/refresh');
  const body = await response.json();
  if (!response.ok) throw new Error(body.error ?? 'Unable to load patients');
  return body as ReviewedAnalysis;
}

// Called only by the explicit confirmation action in SubmissionPreview.
export async function sendApprovedSubmission(reviewId: string): Promise<unknown> {
  const response = await fetch('/api/submissions', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ reviewId, approved: true }),
  });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error ?? 'Submission status could not be determined.');
  return body;
}
