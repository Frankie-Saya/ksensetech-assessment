import { useRef, useState } from 'react';
import { formatAlerts } from '../src/alerts';
import type { Alerts } from '../src/scoring';
import './preview.css';

export function SubmissionPreview({ alerts, onClose }: { alerts: Alerts; onClose: () => void }) {
  const json = formatAlerts(alerts);
  const text = useRef<HTMLTextAreaElement>(null);
  const [message, setMessage] = useState('');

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

  return <section className="panel preview" aria-label="Submission payload preview">
    <div className="preview-head"><div><div className="eyebrow">MANUAL EXPORT</div><h2>Submission payload</h2></div><button className="detail" onClick={onClose}>Close</button></div>
    <p>Review these lists before submitting them yourself. This page does not send the payload.</p>
    <textarea ref={text} aria-label="Submission JSON" value={json} readOnly spellCheck={false}/>
    <div className="preview-actions"><button className="detail" onClick={() => void copy()}>Copy JSON</button><button className="detail" onClick={download}>Download JSON</button><span role="status">{message}</span></div>
  </section>;
}
