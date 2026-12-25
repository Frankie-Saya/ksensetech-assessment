import type { Alerts } from './scoring';

const BASE = 'https://assessment.ksensetech.com/api';
type Fetcher = (input: string, init?: RequestInit) => Promise<Response>;
type Options = { fetcher?: Fetcher; sleep?: (ms: number) => Promise<void>; base?: string };
const delay = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));
const record = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function retryDelay(response: Response | undefined, attempt: number) {
  const header = response?.headers.get('retry-after');
  if (header) {
    const seconds = Number(header);
    const ms = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(header) - Date.now();
    if (Number.isFinite(ms) && ms >= 0) return Math.min(ms, 30_000);
  }
  return response?.status === 429
    ? Math.min(5000 * 2 ** attempt, 30_000)
    : Math.min(500 * 2 ** attempt, 8000);
}

async function getPage(page: number, limit: number, key: string, options: Options) {
  const fetcher = options.fetcher ?? fetch;
  const sleep = options.sleep ?? delay;
  const url = `${options.base ?? BASE}/patients?page=${page}&limit=${limit}`;
  for (let attempt = 0; attempt < 4; attempt++) {
    let response: Response;
    try {
      response = await fetcher(url, { headers: { 'x-api-key': key }, signal: AbortSignal.timeout(15_000) });
    } catch {
      if (attempt === 3) throw new Error('Patient request failed after retries');
      await sleep(retryDelay(undefined, attempt));
      continue;
    }
    if (response.ok) return await response.json() as unknown;
    if (![429, 500, 502, 503, 504].includes(response.status) || attempt === 3) {
      throw new Error(`Patient request failed on page ${page} (HTTP ${response.status})`);
    }
    await sleep(retryDelay(response, attempt));
  }
  throw new Error('Patient request failed');
}

export async function fetchPatients(key: string, options: Options = {}) {
  if (!key.trim()) throw new Error('DEMO_MED_API_KEY is required');
  const patients: Record<string, unknown>[] = [];
  const limit = 20;
  for (let page = 1; page <= 1000; page++) {
    const body = await getPage(page, limit, key, options);
    const rows = Array.isArray(body) ? body : record(body) ? body.data ?? body.patients ?? body.results : undefined;
    if (!Array.isArray(rows) || !rows.every(record)) throw new Error(`Unexpected patient response on page ${page}`);
    patients.push(...rows);
    const pagination = record(body) && record(body.pagination) ? body.pagination : undefined;
    let hasNext: boolean;
    if (typeof pagination?.hasNext === 'boolean') hasNext = pagination.hasNext;
    else if (typeof pagination?.totalPages === 'number') hasNext = page < pagination.totalPages;
    else hasNext = rows.length === limit;
    if (!hasNext) return patients;
    if (rows.length === 0) throw new Error(`Empty page ${page} reports more results`);
    await (options.sleep ?? delay)(2000);
  }
  throw new Error('Pagination exceeded the 1,000-page limit');
}

// Submission is deliberately a single request because attempts are limited.
export async function submitAlerts(key: string, alerts: Alerts, options: Options = {}) {
  if (!key.trim()) throw new Error('DEMO_MED_API_KEY is required');
  const response = await (options.fetcher ?? fetch)(`${options.base ?? BASE}/submit-assessment`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': key },
    body: JSON.stringify(alerts), signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`Submission returned HTTP ${response.status}; check attempt status before retrying`);
  return await response.json() as unknown;
}
