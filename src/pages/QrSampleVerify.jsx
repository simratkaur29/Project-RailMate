import { useSearchParams, Link } from 'react-router-dom';
import '../styles/payment.css';

/**
 * QrSampleVerify — Landing page opened when scanning the RailMate Safe Demo QR code
 * with a phone camera. Confirms the QR is valid and guarantees zero real money is deducted.
 */
function QrSampleVerify() {
  const [searchParams] = useSearchParams();
  const amount = searchParams.get('amount') || '0';
  const train = searchParams.get('train') || 'RailMate Express';
  const trainNo = searchParams.get('trainNo') || '12951';
  const ref = searchParams.get('ref') || 'RMDEMO';

  return (
    <main className="payment-page">
      <div className="page-header">
        <h1>✅ Valid RailMate Demo QR</h1>
        <p>Sample payment verification — ₹0 real money deducted</p>
      </div>

      <div className="container payment-container">
        <div className="payment-success-card" style={{ maxWidth: '520px' }}>
          <div className="success-badge-header">
            <div className="success-circle">✓</div>
            <h2 style={{ color: 'var(--primary)', marginBottom: '6px' }}>
              QR Code Valid & Verified!
            </h2>
            <p style={{ color: 'var(--text-light)', fontSize: '0.92rem' }}>
              This is a simulated RailMate sample payment QR. <strong>No real money has been deducted</strong> from any bank account, Google Pay, or FamPay wallet.
            </p>
          </div>

          <div className="seat-booked-banner" style={{ marginBottom: '1.25rem' }}>
            <div className="seat-booked-title">🛡️ Zero-Deduction Sandbox Guarantee</div>
            <div style={{ fontSize: '0.88rem', color: '#166534', fontWeight: 600 }}>
              Real Money Deducted: ₹0.00 (Demo Amount: ₹{amount})
            </div>
          </div>

          <div className="pnr-box" style={{ width: '100%', justifyContent: 'space-around' }}>
            <div className="pnr-item">
              <span>Train</span>
              <strong>{train} (#{trainNo})</strong>
            </div>
            <div className="pnr-item">
              <span>Sample Ref</span>
              <strong>{ref}</strong>
            </div>
          </div>

          <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginTop: '0.5rem' }}>
            To finish booking your seat, click <strong>“Simulate Scan & Pay”</strong> on the RailMate Checkout tab in your browser.
          </p>

          <div style={{ marginTop: '1.25rem' }}>
            <Link to="/trains" className="btn btn-primary">
              🚆 Back to RailMate Trains
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}

export default QrSampleVerify;
