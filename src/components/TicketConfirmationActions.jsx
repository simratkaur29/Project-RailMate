import { useState, useEffect, useCallback, useRef } from 'react';
import { generateTicketPdf } from '../utils/generateTicketPdf';
import {
  sendBookingEmail,
  getEmailConfig,
  saveEmailConfig,
} from '../utils/sendBookingEmail';
import { useToast } from '../context/ToastContext';

/**
 * TicketConfirmationActions — Handles PDF e-ticket download and
 * automatic booking confirmation email dispatch via EmailJS with loading, retry,
 * quick setup, and preview states.
 */
function TicketConfirmationActions({ booking, autoSendEmail = true }) {
  const toastCtx = useToast();
  const showToast = toastCtx?.showToast;

  const [emailState, setEmailState] = useState({
    status: 'idle', // 'idle' | 'sending' | 'sent' | 'unconfigured' | 'error'
    error: null,
    preview: null,
  });
  const [showPreview, setShowPreview] = useState(false);
  const [showSetup, setShowSetup] = useState(false);
  const [configForm, setConfigForm] = useState(() => {
    const current = getEmailConfig();
    return {
      serviceId: current.serviceId || '',
      templateId: current.templateId || '',
      publicKey: current.publicKey || '',
    };
  });
  const sentForBookingIdRef = useRef(null);

  const triggerEmail = useCallback(async () => {
    if (!booking) return;
    setEmailState((prev) => ({ ...prev, status: 'sending', error: null }));

    const result = await sendBookingEmail(booking);

    if (result.ok) {
      setEmailState({
        status: 'sent',
        error: null,
        preview: result.emailPreview,
      });
      setShowSetup(false);
      if (showToast) {
        showToast(`Confirmation email sent to ${result.emailPreview.to_email}`, 'success');
      }
    } else if (result.mode === 'unconfigured') {
      setEmailState({
        status: 'unconfigured',
        error: result.error,
        preview: result.emailPreview,
      });
      if (showToast) {
        showToast('Connect your EmailJS keys to send real emails to your inbox.', 'info');
      }
    } else {
      setEmailState({
        status: 'error',
        error: result.error,
        preview: result.emailPreview,
      });
      if (showToast) {
        showToast(`Email failed: ${result.error}`, 'error');
      }
    }
  }, [booking, showToast]);

  useEffect(() => {
    if (!autoSendEmail || !booking?.id) return;
    if (sentForBookingIdRef.current === booking.id) return;
    sentForBookingIdRef.current = booking.id;
    triggerEmail();
  }, [autoSendEmail, booking?.id, triggerEmail]);

  const handleDownloadPdf = () => {
    generateTicketPdf(booking);
    if (showToast) {
      showToast(`Ticket PDF downloaded (RAILMATE_Ticket_${booking.id}.pdf)`, 'success');
    }
  };

  const handleSaveAndSend = (e) => {
    e.preventDefault();
    if (!configForm.serviceId.trim() || !configForm.templateId.trim() || !configForm.publicKey.trim()) {
      if (showToast) {
        showToast('Please enter Service ID, Template ID, and Public Key.', 'warning');
      }
      return;
    }
    saveEmailConfig(configForm);
    triggerEmail();
  };

  if (!booking) return null;

  return (
    <div className="ticket-actions-wrapper no-print">
      {/* Primary PDF & Email Action Buttons */}
      <div className="ticket-action-buttons">
        <button
          type="button"
          className="btn btn-primary"
          onClick={handleDownloadPdf}
        >
          📄 Download Ticket PDF
        </button>

        <button
          type="button"
          className="btn btn-outline"
          onClick={triggerEmail}
          disabled={emailState.status === 'sending'}
        >
          {emailState.status === 'sending'
            ? '⏳ Sending Email...'
            : emailState.status === 'sent'
            ? '📧 Resend Email'
            : '📧 Send Ticket Email'}
        </button>
      </div>

      {/* Email Status Feedback Banner */}
      {emailState.status === 'sending' && (
        <div className="email-status-banner email-sending">
          <span>⏳ Sending booking confirmation email to <strong>{booking.email || booking.userEmail}</strong>...</span>
        </div>
      )}

      {emailState.status === 'sent' && (
        <div className="email-status-banner email-sent">
          <div>
            <span>✅ Confirmation email sent to <strong>{emailState.preview?.to_email}</strong></span>
          </div>
          <button
            type="button"
            className="btn btn-sm btn-outline"
            onClick={() => setShowPreview((prev) => !prev)}
          >
            {showPreview ? 'Hide Email Copy' : 'View Email Copy'}
          </button>
        </div>
      )}

      {emailState.status === 'unconfigured' && (
        <div className="email-status-banner email-warning">
          <div style={{ flex: 1 }}>
            <strong>📧 Connect EmailJS to Deliver Real Emails</strong>
            <p style={{ margin: '4px 0 0', fontSize: '0.84rem' }}>
              Enter your free <strong>emailjs.com</strong> keys below (or in <code>.env</code>) to send this ticket to{' '}
              <strong>{emailState.preview?.to_email}</strong>.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => setShowSetup((prev) => !prev)}
            >
              {showSetup ? 'Close Setup' : '⚙️ Connect EmailJS'}
            </button>
            <button
              type="button"
              className="btn btn-sm btn-outline"
              onClick={() => setShowPreview((prev) => !prev)}
            >
              {showPreview ? 'Hide Email Preview' : 'Preview Email'}
            </button>
          </div>
        </div>
      )}

      {emailState.status === 'error' && (
        <div className="email-status-banner email-error">
          <div style={{ flex: 1 }}>
            <strong>⚠️ Could not send confirmation email:</strong> {emailState.error}
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-sm btn-outline"
              onClick={() => setShowSetup((prev) => !prev)}
            >
              {showSetup ? 'Close Keys' : '⚙️ Edit EmailJS Keys'}
            </button>
            <button
              type="button"
              className="btn btn-sm btn-danger"
              onClick={triggerEmail}
            >
              🔄 Retry Email
            </button>
          </div>
        </div>
      )}

      {/* Quick In-App EmailJS Configuration Form */}
      {showSetup && (
        <form className="email-preview-box" style={{ padding: '14px' }} onSubmit={handleSaveAndSend}>
          <div style={{ fontWeight: 700, color: 'var(--primary)', marginBottom: '8px' }}>
            Connect Your EmailJS Account (emailjs.com)
          </div>
          <p style={{ fontSize: '0.82rem', color: 'var(--text-light)', marginBottom: '12px' }}>
            In your EmailJS template, set <strong>To Email</strong> to <code>{'{{to_email}}'}</code>,{' '}
            <strong>Subject</strong> to <code>{'{{subject}}'}</code>, and body to <code>{'{{message}}'}</code>.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="ejs-service">Service ID</label>
              <input
                id="ejs-service"
                type="text"
                placeholder="service_xxxxxxx"
                value={configForm.serviceId}
                onChange={(e) => setConfigForm({ ...configForm, serviceId: e.target.value })}
              />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="ejs-template">Template ID</label>
              <input
                id="ejs-template"
                type="text"
                placeholder="template_xxxxxxx"
                value={configForm.templateId}
                onChange={(e) => setConfigForm({ ...configForm, templateId: e.target.value })}
              />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="ejs-pubkey">Public Key</label>
              <input
                id="ejs-pubkey"
                type="text"
                placeholder="Your Public Key"
                value={configForm.publicKey}
                onChange={(e) => setConfigForm({ ...configForm, publicKey: e.target.value })}
              />
            </div>
          </div>
          <div style={{ marginTop: '12px', display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-sm btn-outline" onClick={() => setShowSetup(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-sm btn-primary">
              💾 Save & Send Email Now
            </button>
          </div>
        </form>
      )}

      {/* Email Content Preview */}
      {showPreview && emailState.preview && (
        <div className="email-preview-box">
          <div className="email-preview-header">
            <div><strong>To:</strong> {emailState.preview.to_email}</div>
            <div><strong>Subject:</strong> {emailState.preview.subject}</div>
          </div>
          <pre className="email-preview-body">{emailState.preview.message}</pre>
        </div>
      )}
    </div>
  );
}

export default TicketConfirmationActions;
