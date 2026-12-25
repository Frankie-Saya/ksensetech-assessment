import { useEffect, useRef } from 'react';

export function SubmissionConfirmation({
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
      className="submission-dialog"
      aria-labelledby="submission-confirmation-title"
      aria-describedby="submission-confirmation-description"
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
    >
      <div className="eyebrow">ASSESSMENT SUBMISSION</div>
      <h2 id="submission-confirmation-title">Confirm submission</h2>
      <p id="submission-confirmation-description">
        Send the reviewed alert lists to the assessment API? This will consume one assessment
        attempt.
      </p>
      <div className="dialog-actions">
        <button className="detail" autoFocus onClick={onCancel}>
          Cancel
        </button>
        <button className="send-button" onClick={onConfirm}>
          Confirm and send
        </button>
      </div>
    </dialog>
  );
}
