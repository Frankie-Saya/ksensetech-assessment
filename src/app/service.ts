import { analyze, type Analysis } from '../domain/scoring';
import { validateSubmission, type Validation } from '../domain/validation';
import type { AssessmentGateway } from './ports';

export type ReviewedAnalysis = Analysis & { reviewId: string; validation: Validation };
type Review = { analysis: Analysis; expiresAt: number; attempted: boolean };

export class ReviewError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 404 | 409 | 410 | 502,
  ) {
    super(message);
  }
}

export class AssessmentService {
  private reviews = new Map<string, Review>();
  private pending: Promise<ReviewedAnalysis> | undefined;

  constructor(
    private gateway: AssessmentGateway,
    private now = Date.now,
    private newId: () => string = () => crypto.randomUUID(),
  ) {}

  review(): Promise<ReviewedAnalysis> {
    // Concurrent reads share one upstream retrieval and one review snapshot.
    this.pending ??= this.load().finally(() => {
      this.pending = undefined;
    });
    return this.pending;
  }

  private async load(): Promise<ReviewedAnalysis> {
    const analysis = analyze(await this.gateway.listPatients());
    const time = this.now();
    for (const [id, review] of this.reviews) {
      if (review.expiresAt <= time) this.reviews.delete(id);
    }
    if (this.reviews.size >= 100) this.reviews.delete(this.reviews.keys().next().value!);
    const reviewId = this.newId();
    this.reviews.set(reviewId, {
      analysis: structuredClone(analysis),
      expiresAt: time + 15 * 60_000,
      attempted: false,
    });
    return { ...analysis, reviewId, validation: validateSubmission(analysis) };
  }

  async submit(reviewId: unknown, approved: unknown): Promise<unknown> {
    if (approved !== true || typeof reviewId !== 'string' || !reviewId) {
      throw new ReviewError('Explicit approval and a review ID are required.', 400);
    }
    const review = this.reviews.get(reviewId);
    if (!review)
      throw new ReviewError('Review not found. Refresh and review the lists again.', 404);
    if (review.expiresAt <= this.now())
      throw new ReviewError('Review expired. Refresh and review the lists again.', 410);
    if (review.attempted)
      throw new ReviewError('This review has already been submitted or attempted.', 409);
    if (!validateSubmission(review.analysis).passed)
      throw new ReviewError('Submission checks failed. Refresh and review the data again.', 409);
    // Record the attempt before awaiting the gateway to prevent duplicate sends.
    review.attempted = true;
    try {
      return await this.gateway.submit(structuredClone(review.analysis.alerts));
    } catch {
      throw new ReviewError(
        'Submission status is uncertain. Check the assessment attempt status before preparing another submission.',
        502,
      );
    }
  }
}
