import type { AssessmentGateway } from '../../application/assessment/ports';
import type { Alerts } from '../../domain/assessment/scoring';

const BASE = 'https://assessment.ksensetech.com/api';
type Fetcher = (input: string, init?: RequestInit) => Promise<Response>;
type Options = { fetcher?: Fetcher; sleep?: (ms: number) => Promise<void>; base?: string };
const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const record = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

function retryDelay(response: Response | undefined, attempt: number) {
  const header = response?.headers.get('retry-after');
  if (header) {
    const seconds = Number(header);
    const ms = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(header) - Date.now();
    if (Number.isFinite(ms) && ms >= 0) {
      if (ms > 30_000) throw new Error('API retry delay exceeds 30 seconds; try again later');
      return ms;
    }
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
      response = await fetcher(url, {
        method: 'GET',
        headers: { 'x-api-key': key },
        signal: AbortSignal.timeout(15_000),
      });
    } catch {
      if (attempt === 3) throw new Error('Patient request failed after retries');
      await sleep(retryDelay(undefined, attempt));
      continue;
    }
    if (response.ok) {
      try {
        return (await response.json()) as unknown;
      } catch {
        if (attempt === 3) throw new Error(`Invalid JSON on page ${page} after retries`);
        await sleep(retryDelay(undefined, attempt));
        continue;
      }
    }
    if (![429, 500, 502, 503, 504].includes(response.status) || attempt === 3) {
      throw new Error(`Patient request failed on page ${page} (HTTP ${response.status})`);
    }
    await sleep(retryDelay(response, attempt));
  }
  throw new Error('Patient request failed');
}

function pageNumber(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0) return value;
  if (typeof value === 'string' && /^\d+$/.test(value.trim())) {
    const n = Number(value);
    if (Number.isSafeInteger(n)) return n;
  }
  return undefined;
}

function normalizePatient(row: Record<string, unknown>) {
  const p = record(row.patient) ? row.patient : row;
  let bp = p.blood_pressure ?? p.bloodPressure;
  if (record(bp)) {
    const systolic = bp.systolic;
    const diastolic = bp.diastolic;
    bp =
      (typeof systolic === 'number' || typeof systolic === 'string') &&
      (typeof diastolic === 'number' || typeof diastolic === 'string')
        ? `${systolic}/${diastolic}`
        : null;
  }
  return {
    ...p,
    patient_id: p.patient_id ?? p.patientId,
    blood_pressure: bp,
    temperature: p.temperature ?? p.temperature_f,
  };
}

export async function fetchPatients(key: string, options: Options = {}) {
  if (!key.trim()) throw new Error('DEMO_MED_API_KEY is required');
  const patients: Record<string, unknown>[] = [];
  const limit = 20;
  for (let page = 1; page <= 1000; page++) {
    const body = await getPage(page, limit, key, options);
    const payload = record(body) && record(body.data) ? body.data : body;
    const rows = Array.isArray(payload)
      ? payload
      : record(payload)
        ? (payload.data ?? payload.patients ?? payload.results)
        : undefined;
    if (!Array.isArray(rows) || !rows.every(record))
      throw new Error(`Unexpected patient response on page ${page}`);
    patients.push(...rows.map(normalizePatient));
    const pagination =
      record(body) && record(body.pagination)
        ? body.pagination
        : record(payload) && record(payload.pagination)
          ? payload.pagination
          : undefined;
    const reportedPage = pageNumber(pagination?.page);
    if (reportedPage !== undefined && reportedPage !== page)
      throw new Error(`Unexpected pagination page on page ${page}`);
    const totalPages = pageNumber(pagination?.totalPages ?? pagination?.total_pages);
    const total = pageNumber(pagination?.total);
    let hasNext: boolean;
    if (typeof pagination?.hasNext === 'boolean') hasNext = pagination.hasNext;
    else if (typeof pagination?.has_next === 'boolean') hasNext = pagination.has_next;
    else if (totalPages !== undefined) hasNext = page < totalPages;
    else if (total !== undefined) hasNext = patients.length < total;
    else hasNext = rows.length > 0; // Without metadata, continue until an empty page.
    if (
      hasNext &&
      ((totalPages !== undefined && page >= totalPages) ||
        (total !== undefined && patients.length >= total))
    ) {
      throw new Error('Inconsistent pagination metadata');
    }
    if (!hasNext) {
      if (total !== undefined && patients.length !== total)
        throw new Error('Patient count does not match pagination total');
      if (totalPages !== undefined && page < totalPages)
        throw new Error('Inconsistent pagination metadata');
      return patients;
    }
    if (rows.length === 0) throw new Error(`Empty page ${page} reports more results`);
    await (options.sleep ?? delay)(2000);
  }
  throw new Error('Pagination exceeded the 1,000-page limit');
}

export function createDemoMedGateway(key: string, options: Options = {}): AssessmentGateway {
  return {
    listPatients: () => fetchPatients(key, options),
    async submit(alerts: Alerts) {
      if (!key.trim()) throw new Error('DEMO_MED_API_KEY is required');
      // A submission consumes an attempt. Never retry it automatically.
      const response = await (options.fetcher ?? fetch)(
        `${options.base ?? BASE}/submit-assessment`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-api-key': key },
          body: JSON.stringify(alerts),
          signal: AbortSignal.timeout(30_000),
        },
      );
      if (!response.ok) throw new Error(`Assessment API returned HTTP ${response.status}`);
      return (await response.json()) as unknown;
    },
  };
}
