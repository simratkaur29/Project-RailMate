import { useState } from 'react';
import { getEmailConfig, saveEmailConfig } from '../utils/sendBookingEmail';
import { useToast } from '../context/ToastContext';

/**
 * EmailJsSetupCard — Reusable inline form to save EmailJS Service ID,
 * Template ID, and Public Key into localStorage when .env is not configured.
 */
function EmailJsSetupCard({ onSaved, onCancel, submitLabel = '💾 Save & Send Email Now' }) {
  const toastCtx = useToast();
  const showToast = toastCtx?.showToast;

  const [configForm, setConfigForm] = useState(() => {
    const current = getEmailConfig();
    return {
      serviceId: current.serviceId || '',
      templateId: current.templateId || '',
      publicKey: current.publicKey || '',
    };
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!configForm.serviceId.trim() || !configForm.templateId.trim() || !configForm.publicKey.trim()) {
      if (showToast) {
        showToast('Please enter Service ID, Template ID, and Public Key.', 'warning');
      }
      return;
    }
    saveEmailConfig(configForm);
    if (onSaved) onSaved();
  };

  return (
    <form className="email-preview-box" style={{ padding: '14px' }} onSubmit={handleSubmit}>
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
        {onCancel && (
          <button type="button" className="btn btn-sm btn-outline" onClick={onCancel}>
            Cancel
          </button>
        )}
        <button type="submit" className="btn btn-sm btn-primary">
          {submitLabel}
        </button>
      </div>
    </form>
  );
}

export default EmailJsSetupCard;
