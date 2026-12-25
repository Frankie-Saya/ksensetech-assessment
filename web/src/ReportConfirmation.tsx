import { useEffect, useRef } from 'react';

export function ReportConfirmation({
  onCancel,
  onConfirm,
}: {
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    element.showModal();
    return () => element.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      className="report-dialog"
      aria-labelledby="report-confirmation-title"
      aria-describedby="report-confirmation-description"
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
    >
      <div className="eyebrow">ASSESSMENT REPORT</div>
      <h2 id="report-confirmation-title">Confirm report</h2>
      <p id="report-confirmation-description">
        Send the reviewed report to the assessment API? This will consume one assessment attempt.
      </p>
      <div className="dialog-actions">
        <button className="detail" autoFocus onClick={onCancel}>
          Cancel
        </button>
        <button className="send-button" onClick={onConfirm}>
          Confirm and Send
        </button>
      </div>
    </dialog>
  );
}
