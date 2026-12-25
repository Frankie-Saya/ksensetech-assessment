import type { Alerts } from '../../domain/assessment/scoring';

export interface AssessmentGateway {
  listPatients(): Promise<Record<string, unknown>[]>;
  submit(alerts: Alerts): Promise<unknown>;
}
