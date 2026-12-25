import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { Score } from '../../src/domain/scoring';
import type { ReviewedAnalysis } from '../../src/app/service';
import { ReportPreview } from './ReportPreview';
import { loadReview } from './api';
import './styles.css';

type Filter = 'all' | 'high' | 'fever' | 'quality';
const labels = { blood_pressure: 'Blood pressure', temperature: 'Temperature', age: 'Age' };

function Mark() {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true">
      <rect width="40" height="40" rx="12" fill="#a7f3d0" />
      <path
        d="M7 21h8l3-9 5 17 3-8h7"
        fill="none"
        stroke="#103d39"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Workspace() {
  const [data, setData] = useState<ReviewedAnalysis | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [selected, setSelected] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState(false);
  const [sending, setSending] = useState(false);

  async function load() {
    setBusy(true);
    setError('');
    setPreview(false);
    try {
      setData(await loadReview());
      setFilter('all');
      setSelected(null);
    } catch (e) {
      setData(null);
      setError(e instanceof Error ? e.message : 'Unable to load patients');
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    void load();
  }, []);

  const cards: { key: Filter; label: string; count: number; hint: string; tone: string }[] = [
    {
      key: 'all',
      label: 'Patients reviewed',
      count: data?.scores.length ?? 0,
      hint: 'All records',
      tone: 'slate',
    },
    {
      key: 'high',
      label: 'High risk',
      count: data?.alerts.high_risk_patients.length ?? 0,
      hint: 'Score ≥ 4',
      tone: 'rose',
    },
    {
      key: 'fever',
      label: 'Fever',
      count: data?.alerts.fever_patients.length ?? 0,
      hint: 'Temperature ≥ 99.6°F',
      tone: 'amber',
    },
    {
      key: 'quality',
      label: 'Data issues',
      count: data?.alerts.data_quality_issues.length ?? 0,
      hint: 'Missing or invalid fields',
      tone: 'blue',
    },
  ];
  function matches(s: Score, f: Filter) {
    return (
      f === 'all' ||
      (f === 'high' && s.total >= 4) ||
      (f === 'fever' && s.fever) ||
      (f === 'quality' && s.issues.length > 0)
    );
  }
  const rows = data?.scores.filter((s) => matches(s, filter)) ?? [];

  return (
    <>
      <header className="top">
        <div className="top-inner">
          <div className="brand">
            <Mark />
            <span>
              DemoMed <small>HEALTHCARE</small>
            </span>
          </div>
          <div className="top-tag">
            <span className="dot" /> Assessment workspace
          </div>
        </div>
      </header>
      <main>
        <section className="intro">
          <div>
            <div className="eyebrow">CLINICAL DATA REVIEW</div>
            <h1>Patient risk overview</h1>
            <p>Review calculated risk scores and identify records that need attention.</p>
          </div>
          <div className="actions">
            <span className="source">
              <span className="dot" /> Assessment API
            </span>
            <button disabled={busy || sending} onClick={() => void load()}>
              {busy ? 'Fetching…' : 'Fetch API'}
            </button>
            <button
              className="primary"
              disabled={busy || sending || !data}
              aria-expanded={preview}
              onClick={() => setPreview(!preview)}
            >
              Prepare Report
            </button>
          </div>
        </section>
        <div
          className={busy ? 'fetch-status' : 'sr'}
          role="status"
          aria-live="polite"
          aria-atomic="true"
        >
          {busy ? (
            <>
              <span className="fetch-spinner" aria-hidden="true" />
              <div>
                <strong>Fetching API data</strong>
                <p>
                  Retrieving patient records and calculating risk scores. You can keep browsing.
                </p>
              </div>
            </>
          ) : error ? (
            'API fetch failed.'
          ) : (
            'API data loaded.'
          )}
        </div>
        {error && (
          <div className="error" role="alert">
            {error}
          </div>
        )}
        {data && (
          <div hidden={!preview}>
            <ReportPreview
              key={data.reviewId}
              alerts={data.alerts}
              validation={data.validation}
              reviewId={data.reviewId}
              onSendingChange={setSending}
              onClose={() => setPreview(false)}
            />
          </div>
        )}
        <section className="metrics" aria-label="Alert filters">
          {cards.map((c) => (
            <button
              key={c.key}
              className={`metric ${c.tone} ${filter === c.key ? 'active' : ''}`}
              onClick={() => {
                setFilter(c.key);
                setSelected(null);
              }}
              aria-pressed={filter === c.key}
            >
              <span className="metric-label">
                <i />
                {c.label}
              </span>
              <strong>{data ? c.count : '—'}</strong>
              <span className="hint">{c.hint}</span>
            </button>
          ))}
        </section>
        <section className="panel">
          <div className="panel-head">
            <div>
              <div className="eyebrow">RECORDS</div>
              <h2>Patient scores</h2>
            </div>
            <span className="count">{rows.length} records</span>
          </div>
          <div className="tabs" aria-label="Filter records">
            {cards.map((c) => (
              <button
                key={c.key}
                aria-pressed={filter === c.key}
                className={filter === c.key ? 'chosen' : ''}
                onClick={() => {
                  setFilter(c.key);
                  setSelected(null);
                }}
              >
                {c.key === 'all' ? 'All patients' : c.label}
              </button>
            ))}
          </div>
          {busy && (
            <div className="scores-loading" aria-hidden="true">
              <span className="fetch-spinner scores-spinner" />
              <strong>Loading patient scores…</strong>
            </div>
          )}
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Patient ID</th>
                  <th>Risk score</th>
                  <th>Fever</th>
                  <th>Data quality</th>
                  <th>
                    <span className="sr">Details</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((s) => (
                  <React.Fragment key={s.id}>
                    <tr>
                      <td className="id">{s.id}</td>
                      <td>
                        <span className={`score ${s.total >= 4 ? 'high' : ''}`}>
                          {s.total} / 7 {s.total >= 4 && '· High'}
                        </span>
                      </td>
                      <td>{s.fever ? <span className="badge amber-b">Fever</span> : '—'}</td>
                      <td>
                        {s.issues.length ? (
                          <span className="badge blue-b">
                            {s.issues.length} issue{s.issues.length > 1 ? 's' : ''}
                          </span>
                        ) : (
                          <span className="muted">Complete</span>
                        )}
                      </td>
                      <td>
                        <button
                          className="detail"
                          aria-expanded={selected === s.id}
                          onClick={() => setSelected(selected === s.id ? null : s.id)}
                        >
                          {selected === s.id ? 'Close' : 'Details'}
                        </button>
                      </td>
                    </tr>
                    {selected === s.id && (
                      <tr className="expanded">
                        <td colSpan={5}>
                          Blood pressure {s.bp} · Temperature {s.temperature} · Age {s.age}
                          {s.issues.length > 0 && (
                            <div>
                              Invalid or missing: {s.issues.map((i) => labels[i]).join(', ')}
                            </div>
                          )}
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
            {rows.length === 0 && !busy && (
              <p className="empty">
                {error && !data ? 'Patient records could not be loaded.' : 'No matching records.'}
              </p>
            )}
          </div>
        </section>
        <footer>DemoMed · Fictional assessment data · For demonstration only</footer>
      </main>
    </>
  );
}

createRoot(document.getElementById('root')!).render(<Workspace />);
