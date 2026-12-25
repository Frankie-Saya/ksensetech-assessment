import { useRef, useState } from 'react';
import { formatAlerts } from '../../../../src/domain/assessment/alerts';
import type { Alerts } from '../../../../src/domain/assessment/scoring';
import { sendApprovedSubmission } from './assessment-api';
import './preview.css';

export function SubmissionPreview({
  alerts,
  reviewId,
  onClose,
  onSendingChange,
}: {
  alerts: Alerts;
  reviewId: string;
  onClose: () => void;
  onSendingChange: (sending: boolean) => void;
}) {
  const json = formatAlerts(alerts);
  const text = useRef<HTMLTextAreaElement>(null);
  const [message, setMessage] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [state, setState] = useState<'ready' | 'sending' | 'sent' | 'uncertain'>('ready');
  const [result, setResult] = useState('');

  async function confirmSend() {
    if (state !== 'ready' || !confirming) return;
    setState('sending');
    setConfirming(false);
    onSendingChange(true);
    try {
      const response = await sendApprovedSubmission(reviewId);
      setResult(JSON.stringify(response, null, 2));
      setState('sent');
    } catch (error) {
      setResult(error instanceof Error ? error.message : 'Submission status is uncertain.');
      setState('uncertain');
    } finally {
      onSendingChange(false);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(json);
      setMessage('JSON copied.');
    } catch {
      text.current?.focus();
      text.current?.select();
      setMessage('JSON selected. Copy it with your keyboard.');
    }
  }

  function download() {
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'assessment-results.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage('JSON download prepared.');
  }

  return (
    <section className="panel preview" aria-label="Submission payload preview">
      <div className="preview-head">
        <div>
          <div className="eyebrow">ASSESSMENT REVIEW</div>
          <h2>Submission payload</h2>
        </div>
        <div className="preview-header-actions">
          <button
            className="detail"
            disabled={state === 'sending'}
            onClick={() => {
              setConfirming(false);
              onClose();
            }}
          >
            Close
          </button>
          <button
            className="send-button"
            disabled={state !== 'ready'}
            onClick={() => setConfirming(true)}
          >
            Send Submission
          </button>
        </div>
      </div>
      <p>
        Review the lists below. Sending requires a separate confirmation and consumes one assessment
        attempt.
      </p>
      <textarea ref={text} aria-label="Submission JSON" value={json} readOnly spellCheck={false} />
      <div className="preview-actions">
        <button className="detail" onClick={() => void copy()}>
          Copy JSON
        </button>
        <button className="detail" onClick={download}>
          Download JSON
        </button>
        <span role="status">{message}</span>
      </div>
      {confirming && (
        <div className="confirmation" role="alert">
          <strong>Confirm submission</strong>
          <p>Send these reviewed lists to the assessment API now?</p>
          <div className="preview-actions">
            <button className="detail" onClick={() => setConfirming(false)}>
              Cancel
            </button>
            <button className="send-button" onClick={() => void confirmSend()}>
              Confirm and send
            </button>
          </div>
        </div>
      )}
      {state === 'sending' && <p role="status">Sending submission…</p>}
      {(state === 'sent' || state === 'uncertain') && (
        <div className="submission-result" role="status">
          <strong>
            {state === 'sent'
              ? 'Assessment response'
              : 'Check submission status before trying again'}
          </strong>
          <pre>{result}</pre>
        </div>
      )}
    </section>
  );
}
