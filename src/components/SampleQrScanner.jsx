import { useEffect, useMemo, useState } from 'react';
import { generateQrMatrix } from '../utils/qrGenerator';

/**
 * SampleQrScanner — Generates a valid, sample QR code SVG for RailMate checkout.
 * Defaults to a zero-deduction Demo Verification QR (no fake UPI ID that triggers
 * NPCI "Beneficiary UPI ID incorrect" errors) and supports optional custom UPI preview.
 */
function SampleQrScanner({
  amount,
  trainName,
  trainNumber,
  preferredApp = 'Google Pay',
  onSimulateScanPay,
  isProcessing = false,
}) {
  const [secondsLeft, setSecondsLeft] = useState(300);
  const [scannedApp, setScannedApp] = useState(
    preferredApp === 'FamPay' ? 'FamPay' : 'Google Pay'
  );
  const [qrMode, setQrMode] = useState('demo'); // 'demo' | 'upi_custom'
  const [customVpa, setCustomVpa] = useState('');
  const [vpaError, setVpaError] = useState('');
  const [zeroAmountLock, setZeroAmountLock] = useState(true);
  const [copiedPayload, setCopiedPayload] = useState(false);

  const safeTrain = String(trainNumber || '12951').replace(/[^a-zA-Z0-9]/g, '');
  const sampleRef = useMemo(
    () => `RMDEMO${safeTrain}`,
    [safeTrain]
  );

  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://railmate.demo';

  const qrPayload = useMemo(() => {
    if (qrMode === 'upi_custom' && /^[\w.-]+@[\w.-]+$/.test(customVpa.trim())) {
      const upiAmt = zeroAmountLock ? '0' : Number(amount || 0).toFixed(2);
      return `upi://pay?pa=${customVpa.trim()}&pn=RailMateDemo&am=${upiAmt}&tn=Train${safeTrain}&cu=INR`;
    }
    const shortTrain = String(trainName || 'Express').slice(0, 20);
    return `${origin}/qr-pay?amount=${Number(amount || 0)}&trainNo=${safeTrain}&train=${encodeURIComponent(
      shortTrain
    )}&ref=${sampleRef}`;
  }, [qrMode, customVpa, zeroAmountLock, amount, safeTrain, trainName, sampleRef, origin]);

  const matrix = useMemo(() => generateQrMatrix(qrPayload), [qrPayload]);

  useEffect(() => {
    setSecondsLeft(300);
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [qrPayload]);

  useEffect(() => {
    if (preferredApp === 'FamPay' || preferredApp === 'Google Pay') {
      setScannedApp(preferredApp);
    }
  }, [preferredApp]);

  const formatTime = (secs) => {
    const m = String(Math.floor(secs / 60)).padStart(2, '0');
    const s = String(secs % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  const handleCopyPayload = () => {
    const textToCopy =
      qrMode === 'upi_custom' && customVpa.trim() ? customVpa.trim() : qrPayload;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(textToCopy).catch(() => {});
    }
    setCopiedPayload(true);
    setTimeout(() => setCopiedPayload(false), 1800);
  };

  const size = matrix.length;
  const quietZone = 2;
  const viewSize = size + quietZone * 2;

  return (
    <div className="sample-scanner-card">
      <div className="sample-scanner-header">
        <span className="sample-qr-badge">VALID SAMPLE QR • ₹0 DEDUCTED</span>
        <span className="qr-timer" aria-label="QR code validity timer">
          ⏱️ Expires in {formatTime(secondsLeft)}
        </span>
      </div>

      {/* Mode Switcher */}
      <div className="qr-mode-switcher">
        <button
          type="button"
          className={`qr-mode-btn ${qrMode === 'demo' ? 'active' : ''}`}
          onClick={() => {
            setQrMode('demo');
            setVpaError('');
          }}
        >
          🛡️ Safe Demo QR (Camera Valid)
        </button>
        <button
          type="button"
          className={`qr-mode-btn ${qrMode === 'upi_custom' ? 'active' : ''}`}
          onClick={() => setQrMode('upi_custom')}
        >
          🔗 Custom UPI VPA QR
        </button>
      </div>

      {qrMode === 'demo' ? (
        <p className="sample-scanner-subtitle">
          Scan with your <strong>Phone Camera</strong> to verify this valid RailMate Demo QR (<strong>₹0 deducted</strong>), or click <strong>Simulate Scan &amp; Pay</strong> below to book your seat for <strong>₹{amount}</strong>.
        </p>
      ) : (
        <div className="custom-upi-qr-box">
          <p className="sample-scanner-subtitle" style={{ marginBottom: '8px' }}>
            Real UPI apps (FamPay / GPay) reject unregistered demo IDs at NPCI with <em>&ldquo;Beneficiary UPI ID incorrect&rdquo;</em>. Enter a registered UPI ID only if you want to preview it in a UPI app (kept at <strong>₹0</strong> by default so no money deducts).
          </p>
          <div className="custom-upi-row">
            <input
              type="text"
              placeholder="Enter valid UPI ID (e.g. yourname@okicici)"
              value={customVpa}
              onChange={(e) => {
                const val = e.target.value;
                setCustomVpa(val);
                if (val && !/^[\w.-]+@[\w.-]+$/.test(val.trim())) {
                  setVpaError('Enter a valid UPI ID format like name@bank');
                } else {
                  setVpaError('');
                }
              }}
            />
          </div>
          {vpaError && <div className="form-error" style={{ textAlign: 'left', marginTop: '4px' }}>{vpaError}</div>}
          <label className="qr-zero-lock">
            <input
              type="checkbox"
              checked={zeroAmountLock}
              onChange={(e) => setZeroAmountLock(e.target.checked)}
            />
            <span>Lock UPI QR amount to ₹0 (do not auto-fill ₹{amount})</span>
          </label>
        </div>
      )}

      <div className="qr-frame-wrapper">
        <div className="qr-frame-corners">
          <div className="qr-scan-line" aria-hidden="true"></div>
          <svg
            viewBox={`0 0 ${viewSize} ${viewSize}`}
            className="sample-qr-svg"
            role="img"
            aria-label={`Valid sample QR code for ${trainName || 'RailMate'} demo payment`}
          >
            <rect width={viewSize} height={viewSize} fill="#ffffff" />
            {matrix.map((row, rIdx) =>
              row.map((dark, cIdx) =>
                dark ? (
                  <rect
                    key={`${rIdx}-${cIdx}`}
                    x={cIdx + quietZone}
                    y={rIdx + quietZone}
                    width={1}
                    height={1}
                    fill="#12355b"
                  />
                ) : null
              )
            )}
          </svg>
        </div>

        <div className="qr-amount-pill">
          Demo Fare: ₹{amount} • Real Deduction: ₹0
        </div>
      </div>

      <div className="qr-vpa-row">
        <span>
          {qrMode === 'upi_custom' && /^[\w.-]+@[\w.-]+$/.test(customVpa.trim())
            ? <>UPI VPA: <code>{customVpa.trim()}</code></>
            : <>Ref: <code>{sampleRef}</code> • Valid {size}×{size} QR</>}
        </span>
        <button
          type="button"
          className="qr-copy-btn"
          onClick={handleCopyPayload}
        >
          {copiedPayload ? '✓ Copied' : qrMode === 'upi_custom' ? 'Copy UPI ID' : 'Copy Demo Link'}
        </button>
      </div>

      <div className="qr-supported-apps">
        <span className="app-chip gpay-chip">G Pay</span>
        <span className="app-chip fampay-chip">FamPay</span>
        <span className="app-chip">PhonePe</span>
        <span className="app-chip">Camera QR</span>
      </div>

      {onSimulateScanPay && (
        <div className="qr-simulate-actions">
          <div className="qr-app-selector">
            <label htmlFor="qr-scan-app">Simulate Scan With:</label>
            <select
              id="qr-scan-app"
              value={scannedApp}
              onChange={(e) => setScannedApp(e.target.value)}
            >
              <option value="Google Pay">Google Pay (GPay)</option>
              <option value="FamPay">FamPay (FamX)</option>
              <option value="BHIM / Any UPI App">Other UPI App</option>
            </select>
          </div>
          <button
            type="button"
            className="btn btn-accent qr-pay-btn"
            disabled={isProcessing || secondsLeft === 0}
            onClick={() => onSimulateScanPay(scannedApp)}
          >
            📲 {secondsLeft === 0 ? 'QR Expired — Refresh' : `Simulate Scan & Pay ₹${amount} (${scannedApp})`}
          </button>
          <small style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            Simulated checkout: ₹0 is deducted from your real account; your seat is booked immediately.
          </small>
          {secondsLeft === 0 && (
            <button
              type="button"
              className="btn btn-outline btn-sm"
              style={{ marginTop: '6px' }}
              onClick={() => setSecondsLeft(300)}
            >
              🔄 Refresh Sample QR
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default SampleQrScanner;
