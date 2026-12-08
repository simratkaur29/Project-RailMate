import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import TicketConfirmationActions from '../components/TicketConfirmationActions';
import SampleQrScanner from '../components/SampleQrScanner';
import { allocateSeats } from '../utils/seatAllocator';
import '../styles/profile.css';
import '../styles/payment.css';

const BANK_OPTIONS = [
  { name: 'State Bank of India (SBI)', code: 'SBIN0001234' },
  { name: 'HDFC Bank', code: 'HDFC0000456' },
  { name: 'ICICI Bank', code: 'ICIC0000789' },
  { name: 'Axis Bank', code: 'UTIB0000321' },
  { name: 'Kotak Mahindra Bank', code: 'KKBK0000654' },
  { name: 'Punjab National Bank (PNB)', code: 'PUNB0001122' },
  { name: 'Bank of Baroda', code: 'BARB0002233' },
  { name: 'Canara Bank', code: 'CNRB0003344' },
];

/**
 * Payment Page — Dedicated checkout flow for RailMate.
 * Supports Google Pay, FamPay, Bank Accounts, Sample QR Scanner, and Cards.
 * Allocates coach & seat numbers upon successful payment and issues confirmation receipt.
 */
function Payment({ user }) {
  const location = useLocation();
  const navigate = useNavigate();
  const bookingOrder = location.state?.bookingOrder;

  const [paymentMethod, setPaymentMethod] = useState('gpay'); // 'gpay' | 'fampay' | 'qr' | 'bank' | 'card'
  const [gpayInput, setGpayInput] = useState('');
  const [showInlineGpayQr, setShowInlineGpayQr] = useState(false);

  const [fampayInput, setFampayInput] = useState('');
  const [showInlineFampayQr, setShowInlineFampayQr] = useState(false);

  const [bankMode, setBankMode] = useState('account'); // 'account' | 'netbanking'
  const [selectedBank, setSelectedBank] = useState('State Bank of India (SBI)');
  const [bankDetails, setBankDetails] = useState({
    holderName: bookingOrder?.passengerName || '',
    accountNumber: '',
    ifsc: '',
  });

  const [cardDetails, setCardDetails] = useState({
    number: '',
    name: bookingOrder?.passengerName || '',
    expiry: '',
    cvv: '',
  });

  const [errors, setErrors] = useState({});
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingLabel, setProcessingLabel] = useState('Processing Payment...');
  const [confirmedBooking, setConfirmedBooking] = useState(null);

  // If no active booking order, show fallback
  if (!bookingOrder) {
    return (
      <main className="payment-page">
        <div className="page-header">
          <h1>💳 Payment Gateway</h1>
          <p>No active booking pending payment</p>
        </div>
        <div className="container payment-container">
          <div className="empty-state card" style={{ padding: '3rem 1.5rem', textAlign: 'center' }}>
            <div className="icon" style={{ fontSize: '3rem' }}>🎫</div>
            <h3>No Booking Selected</h3>
            <p style={{ color: 'var(--text-light)', marginTop: '8px' }}>
              Please select a train and fill in passenger details before proceeding to payment.
            </p>
            <button
              className="btn btn-primary"
              style={{ marginTop: '1.5rem' }}
              onClick={() => navigate('/trains')}
            >
              🔍 Search Trains
            </button>
          </div>
        </div>
      </main>
    );
  }

  const handleBackToBooking = () => {
    if (bookingOrder.train) {
      navigate('/booking', {
        state: {
          train: bookingOrder.train,
          returnTrain: bookingOrder.rawReturnTrain || null,
          restoredOrder: bookingOrder,
        },
      });
    } else {
      navigate(-1);
    }
  };

  // Format Card Number input with spaces every 4 digits
  const handleCardNumberChange = (val) => {
    const raw = val.replace(/\D/g, '').slice(0, 16);
    const formatted = raw.replace(/(\d{4})(?=\d)/g, '$1 ');
    setCardDetails({ ...cardDetails, number: formatted });
    if (errors.cardNumber) setErrors({ ...errors, cardNumber: '' });
  };

  // Format Card Expiry MM/YY
  const handleCardExpiryChange = (val) => {
    let clean = val.replace(/\D/g, '').slice(0, 4);
    if (clean.length > 2) {
      clean = clean.slice(0, 2) + '/' + clean.slice(2);
    }
    setCardDetails({ ...cardDetails, expiry: clean });
    if (errors.cardExpiry) setErrors({ ...errors, cardExpiry: '' });
  };

  const applyGpayHandle = (handle) => {
    const base = (gpayInput.split('@')[0] || bookingOrder.phone || 'traveler').replace(/\s+/g, '');
    setGpayInput(`${base}${handle}`);
    if (errors.gpayInput) setErrors({ ...errors, gpayInput: '' });
  };

  const fillDemoGpay = () => {
    const cleanPhone = (bookingOrder.phone || '9876543210').replace(/\D/g, '').slice(-10);
    setGpayInput(`${cleanPhone}@okicici`);
    setErrors({});
  };

  const fillDemoFampay = () => {
    const first = (bookingOrder.passengerName || 'railmate')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .slice(0, 12) || 'traveler';
    setFampayInput(`${first}@fam`);
    setErrors({});
  };

  const fillDemoBank = () => {
    const matchedBank = BANK_OPTIONS.find((b) => b.name === selectedBank) || BANK_OPTIONS[0];
    setBankDetails({
      holderName: bookingOrder.passengerName || 'Ramesh Kumar',
      accountNumber: '384910294857',
      ifsc: matchedBank.code,
    });
    setErrors({});
  };

  const isValidUpiOrPhone = (value) => {
    const trimmed = value.trim();
    const upiRegex = /^[\w.-]+@[\w.-]+$/;
    const phoneRegex = /^[6-9]\d{9}$/;
    return upiRegex.test(trimmed) || phoneRegex.test(trimmed);
  };

  // Validate payment inputs based on selected method
  const validatePaymentInputs = () => {
    const newErrors = {};

    if (paymentMethod === 'gpay') {
      if (!gpayInput.trim()) {
        newErrors.gpayInput = 'Enter your Google Pay UPI ID (e.g. name@okicici) or 10-digit mobile number.';
      } else if (!isValidUpiOrPhone(gpayInput)) {
        newErrors.gpayInput = 'Enter a valid GPay UPI ID (e.g. name@oksbi) or 10-digit Indian mobile number.';
      }
    } else if (paymentMethod === 'fampay') {
      if (!fampayInput.trim()) {
        newErrors.fampayInput = 'Enter your FamPay UPI ID (e.g. username@fam) or 10-digit FamPay number.';
      } else if (!isValidUpiOrPhone(fampayInput)) {
        newErrors.fampayInput = 'Enter a valid FamPay ID (e.g. username@fam) or 10-digit mobile number.';
      }
    } else if (paymentMethod === 'bank' && bankMode === 'account') {
      if (!bankDetails.holderName.trim() || !/^[A-Za-z\s]{3,50}$/.test(bankDetails.holderName.trim())) {
        newErrors.holderName = 'Enter a valid account holder name (3-50 letters).';
      }
      const acctClean = bankDetails.accountNumber.replace(/\s+/g, '');
      if (!/^\d{9,18}$/.test(acctClean)) {
        newErrors.accountNumber = 'Bank account number must be 9 to 18 digits.';
      }
      const ifscClean = bankDetails.ifsc.trim().toUpperCase();
      if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifscClean)) {
        newErrors.ifsc = 'Enter a valid 11-character IFSC code (e.g. SBIN0001234).';
      }
    } else if (paymentMethod === 'card') {
      const cleanNumber = cardDetails.number.replace(/\s/g, '');
      if (!cleanNumber) {
        newErrors.cardNumber = 'Card number is required.';
      } else if (!/^\d{16}$/.test(cleanNumber)) {
        newErrors.cardNumber = 'Card number must be exactly 16 digits.';
      }

      if (!cardDetails.name.trim()) {
        newErrors.cardName = 'Cardholder name is required.';
      } else if (!/^[A-Za-z\s]{3,50}$/.test(cardDetails.name.trim())) {
        newErrors.cardName = 'Enter a valid cardholder name (letters only).';
      }

      if (!cardDetails.expiry) {
        newErrors.cardExpiry = 'Expiry date (MM/YY) is required.';
      } else if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(cardDetails.expiry)) {
        newErrors.cardExpiry = 'Enter a valid expiry date in MM/YY format.';
      }

      if (!cardDetails.cvv) {
        newErrors.cardCvv = 'CVV is required.';
      } else if (!/^\d{3}$/.test(cardDetails.cvv)) {
        newErrors.cardCvv = 'CVV must be 3 digits.';
      }
    }

    return newErrors;
  };

  // Finalize payment and book seat (or add to Waiting List)
  const isWaitlistBooking = Boolean(bookingOrder.availability?.isWaitlist);

  const completePayment = (paymentMethodLabel, spinnerText) => {
    setProcessingLabel(
      spinnerText ||
        (isWaitlistBooking
          ? 'Verifying payment & adding to Waiting List...'
          : 'Verifying payment & booking your seat...')
    );
    setIsProcessing(true);

    setTimeout(() => {
      const bookingId = 'RM' + Date.now().toString().slice(-8);
      const pnr = '248' + Math.floor(1000000 + Math.random() * 9000000);
      const transactionId = 'TXN' + Math.floor(1000000000 + Math.random() * 9000000000);

      let seatAllocation;
      let waitlistNumber = null;
      let bookingStatus = 'Confirmed';

      if (isWaitlistBooking) {
        const startWl = Number(bookingOrder.availability?.wlNumber) || 1;
        const count = Math.max(1, Number(bookingOrder.passengers) || 1);
        const wlList = Array.from({ length: count }, (_, idx) => `WL ${startWl + idx}`);
        waitlistNumber = wlList.join(', ');
        bookingStatus = 'Waitlisted';
        seatAllocation = {
          coach: 'WL',
          seats: [],
          summary: `${waitlistNumber} (Waiting List)`,
        };
      } else {
        seatAllocation = allocateSeats({
          travelClass: bookingOrder.travelClass,
          seatPreference: bookingOrder.seatPreference,
          passengers: bookingOrder.passengers,
        });
      }

      const confirmedData = {
        id: bookingId,
        pnr,
        transactionId,
        trainName: bookingOrder.trainName,
        trainNumber: bookingOrder.trainNumber,
        source: bookingOrder.source,
        destination: bookingOrder.destination,
        departure: bookingOrder.departure,
        arrival: bookingOrder.arrival,
        duration: bookingOrder.duration,
        journeyType: bookingOrder.journeyType || 'oneWay',
        tripType: bookingOrder.tripType || bookingOrder.journeyType || 'oneWay',
        returnTrain: bookingOrder.returnTrain || null,
        returnDate: bookingOrder.returnDate || null,
        journeyMultiplier: bookingOrder.journeyMultiplier || 1,
        date: bookingOrder.date,
        passengerName: bookingOrder.passengerName,
        email: bookingOrder.email,
        phone: bookingOrder.phone,
        travelClass: bookingOrder.travelClass,
        seatPreference: bookingOrder.seatPreference,
        allocatedCoach: seatAllocation.coach,
        allocatedSeats: seatAllocation.seats,
        seatSummary: seatAllocation.summary,
        waitlistNumber,
        passengers: bookingOrder.passengers,
        baseFare: bookingOrder.baseFare,
        meals: bookingOrder.meals,
        mealFare: bookingOrder.mealFare,
        subtotal: bookingOrder.subtotal,
        gstRate: bookingOrder.gstRate,
        gstAmount: bookingOrder.gstAmount,
        fare: bookingOrder.totalFare,
        paymentMethod: paymentMethodLabel,
        paymentStatus: 'Paid',
        userEmail: user?.email || bookingOrder.email || '',
        status: bookingStatus,
        bookedOn: new Date().toISOString().split('T')[0],
        bookedAt: new Date().toLocaleTimeString(),
      };

      const existingBookings = JSON.parse(localStorage.getItem('railmate_bookings') || '[]');
      existingBookings.push(confirmedData);
      localStorage.setItem('railmate_bookings', JSON.stringify(existingBookings));

      setIsProcessing(false);
      setConfirmedBooking(confirmedData);
    }, 1200);
  };

  // Process payment from main Pay button
  const handlePayNow = (e) => {
    e.preventDefault();

    const validationErrors = validatePaymentInputs();
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    let label = '';
    let spinner = 'Verifying payment & allocating your seat...';

    if (paymentMethod === 'gpay') {
      label = `Google Pay (${gpayInput.trim()})`;
      spinner = 'Waiting for Google Pay approval & booking your seat...';
    } else if (paymentMethod === 'fampay') {
      label = `FamPay (${fampayInput.trim()})`;
      spinner = 'Authorizing FamPay transfer & booking your seat...';
    } else if (paymentMethod === 'qr') {
      label = 'Sample QR Scanner (UPI)';
      spinner = 'Confirming QR scan payment & booking your seat...';
    } else if (paymentMethod === 'bank') {
      if (bankMode === 'account') {
        const last4 = bankDetails.accountNumber.replace(/\s+/g, '').slice(-4);
        label = `Bank Account (${selectedBank} ••${last4})`;
      } else {
        label = `Net Banking (${selectedBank})`;
      }
      spinner = `Connecting to ${selectedBank} & booking your seat...`;
    } else {
      label = `Card (ending in ${cardDetails.number.replace(/\s/g, '').slice(-4)})`;
      spinner = 'Authorizing card payment & booking your seat...';
    }

    completePayment(label, spinner);
  };

  const handleQrScanPay = (appName) => {
    completePayment(
      `Sample QR Scanner (${appName})`,
      `Verifying ${appName} QR scan & booking your seat...`
    );
  };

  // Helper for meals label
  const getMealsDisplay = (meals) => {
    if (!meals) return 'None';
    const items = [];
    if (meals.breakfast) items.push('Breakfast (₹120/person)');
    if (meals.lunch) items.push('Lunch (₹200/person)');
    return items.length > 0 ? items.join(' + ') : 'None (No meals selected)';
  };

  // Confirmed Payment Screen
  if (confirmedBooking) {
    const confirmedIsWaitlist = confirmedBooking.status === 'Waitlisted';
    return (
      <main className="payment-page">
        <div className="page-header no-print">
          <h1>
            {confirmedIsWaitlist
              ? '⏳ Payment Successful — Added to Waiting List!'
              : '✅ Payment Successful & Seat Booked!'}
          </h1>
          <p>
            {confirmedIsWaitlist
              ? 'Your payment is verified and your Waiting List ticket has been issued'
              : 'Your payment is verified and your seat has been confirmed'}
          </p>
        </div>

        <div className="container payment-container">
          <div className="booking-stepper no-print">
            <div className="step-item completed">
              <span className="step-circle">✓</span>
              <span>1. Passenger & Meals</span>
            </div>
            <span className="step-arrow">➔</span>
            <div className="step-item completed">
              <span className="step-circle">✓</span>
              <span>2. Payment & QR Scanner</span>
            </div>
            <span className="step-arrow">➔</span>
            <div className="step-item completed">
              <span className="step-circle">✓</span>
              <span>{confirmedIsWaitlist ? '3. Waitlist Reserved' : '3. Seat Booked'}</span>
            </div>
          </div>

          <div className="payment-success-card">
            <div className="success-badge-header">
              <div className="success-circle">{confirmedIsWaitlist ? '⏳' : '✓'}</div>
              <h2 style={{ color: 'var(--primary)', marginBottom: '4px' }}>
                {confirmedIsWaitlist ? 'Added to Waiting List!' : 'Seat Booked & Ticket Confirmed!'}
              </h2>
              <p style={{ color: 'var(--text-light)', fontSize: '0.92rem' }}>
                Payment of <strong>₹{confirmedBooking.fare}</strong> received via{' '}
                <strong>{confirmedBooking.paymentMethod}</strong>.
              </p>
            </div>

            {/* Highlighted Seat / Waitlist Allocation Banner */}
            <div className={`seat-booked-banner ${confirmedIsWaitlist ? 'is-waitlist' : ''}`}>
              <div className="seat-booked-title">
                {confirmedIsWaitlist
                  ? '⏳ Waiting List Position (Auto-upgrades on cancellation)'
                  : '💺 Confirmed Coach & Seat Allocation'}
              </div>
              <div className="seat-booked-pills">
                {confirmedIsWaitlist ? (
                  <span className="wl-pill">{confirmedBooking.waitlistNumber}</span>
                ) : (
                  <>
                    <span className="coach-pill">Coach {confirmedBooking.allocatedCoach}</span>
                    {confirmedBooking.allocatedSeats?.map((s) => (
                      <span key={s.label} className="seat-pill">
                        Seat {s.seatNumber} • {s.berthLabel}
                      </span>
                    ))}
                  </>
                )}
              </div>
            </div>

            <div className="pnr-box">
              <div className="pnr-item">
                <span>PNR Number</span>
                <strong>{confirmedBooking.pnr}</strong>
              </div>
              <div className="pnr-item">
                <span>Booking ID</span>
                <strong>{confirmedBooking.id}</strong>
              </div>
              <div className="pnr-item">
                <span>Transaction Ref</span>
                <strong>{confirmedBooking.transactionId}</strong>
              </div>
            </div>

            <table className="receipt-table">
              <tbody>
                <tr>
                  <th>Train</th>
                  <td>{confirmedBooking.trainName} (#{confirmedBooking.trainNumber})</td>
                </tr>
                <tr>
                  <th>Route</th>
                  <td>{confirmedBooking.source} ➔ {confirmedBooking.destination}</td>
                </tr>
                <tr>
                  <th>Journey Type</th>
                  <td>
                    {confirmedBooking.journeyType === 'roundTrip'
                      ? '🔄 Round Trip / Return Journey (2 legs)'
                      : '➡️ One-Way Journey'}
                  </td>
                </tr>
                <tr>
                  <th>Journey Date</th>
                  <td>
                    {confirmedBooking.date}
                    {confirmedBooking.returnDate ? ` (Return: ${confirmedBooking.returnDate})` : ''}
                  </td>
                </tr>
                <tr>
                  <th>Passenger</th>
                  <td>{confirmedBooking.passengerName} ({confirmedBooking.passengers} Passenger{confirmedBooking.passengers > 1 ? 's' : ''})</td>
                </tr>
                <tr>
                  <th>Contact</th>
                  <td>{confirmedBooking.phone} | {confirmedBooking.email}</td>
                </tr>
                <tr>
                  <th>Class & Booked Seat(s)</th>
                  <td>{confirmedBooking.travelClass} — {confirmedBooking.seatSummary}</td>
                </tr>
                <tr>
                  <th>Payment Mode</th>
                  <td>{confirmedBooking.paymentMethod}</td>
                </tr>
                <tr>
                  <th>Selected Meals</th>
                  <td>{getMealsDisplay(confirmedBooking.meals)}</td>
                </tr>
                <tr>
                  <th>Base Ticket Fare</th>
                  <td>₹{confirmedBooking.baseFare}</td>
                </tr>
                {confirmedBooking.mealFare > 0 && (
                  <tr>
                    <th>Meal Charges</th>
                    <td>₹{confirmedBooking.mealFare}</td>
                  </tr>
                )}
                <tr>
                  <th>Subtotal (Fare + Meals)</th>
                  <td>₹{confirmedBooking.subtotal}</td>
                </tr>
                <tr>
                  <th style={{ color: 'var(--secondary)' }}>GST (5% on applicable charges)</th>
                  <td style={{ color: 'var(--secondary)' }}>+ ₹{confirmedBooking.gstAmount}</td>
                </tr>
                <tr style={{ background: 'rgba(29, 112, 162, 0.08)', fontWeight: 700 }}>
                  <th style={{ fontSize: '1rem', color: 'var(--primary)' }}>Total Amount Paid</th>
                  <td style={{ fontSize: '1.15rem', color: 'var(--primary)' }}>₹{confirmedBooking.fare}</td>
                </tr>
              </tbody>
            </table>

            <TicketConfirmationActions booking={confirmedBooking} autoSendEmail={true} />

            <div className="no-print" style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap', marginTop: '1.25rem' }}>
              <button
                className="btn btn-outline"
                onClick={() => window.print()}
              >
                🖨️ Print Receipt
              </button>
              <button
                className="btn btn-primary"
                onClick={() => navigate('/my-bookings')}
              >
                🎫 View in My Bookings
              </button>
              <button
                className="btn btn-outline"
                onClick={() => navigate('/trains')}
              >
                🚆 Book Another Train
              </button>
            </div>
          </div>
        </div>
      </main>
    );
  }

  // Active Payment Form
  return (
    <main className="payment-page">
      {/* Simulation processing spinner overlay */}
      {isProcessing && (
        <div className="processing-overlay">
          <div className="processing-box">
            <div className="payment-spinner"></div>
            <h3 style={{ color: 'var(--primary)', marginBottom: '8px' }}>Processing Payment...</h3>
            <p style={{ color: 'var(--text-light)', fontSize: '0.88rem' }}>
              {processingLabel}
            </p>
          </div>
        </div>
      )}

      <div className="page-header">
        <h1>💳 Payment & Checkout</h1>
        <p>Pay via Google Pay, FamPay, Bank Account, or Sample QR Scanner to book your seat</p>
      </div>

      <div className="container payment-container">
        {/* Stepper Bar */}
        <div className="booking-stepper">
          <div className="step-item completed">
            <span className="step-circle">✓</span>
            <span>1. Passenger & Meals</span>
          </div>
          <span className="step-arrow">➔</span>
          <div className="step-item active">
            <span className="step-circle">2</span>
            <span>2. Payment & QR Scanner</span>
          </div>
          <span className="step-arrow">➔</span>
          <div className="step-item">
            <span className="step-circle">3</span>
            <span>3. Seat Booked</span>
          </div>
        </div>

        <div className="payment-grid">
          {/* Left Column: Journey Details & Payment Method */}
          <div>
            {/* Journey Summary Card */}
            <div className="payment-card">
              <div className="payment-card-title">
                <span>🚆</span>
                <span>Journey & Passenger Summary</span>
              </div>
              <div className="booking-summary" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))' }}>
                <div className="summary-item">
                  <label>Train</label>
                  <p>{bookingOrder.trainName} (#{bookingOrder.trainNumber})</p>
                </div>
                <div className="summary-item">
                  <label>Route</label>
                  <p>{bookingOrder.source} ➔ {bookingOrder.destination}</p>
                </div>
                <div className="summary-item">
                  <label>Journey Type</label>
                  <p>{bookingOrder.journeyType === 'roundTrip' ? '🔄 Round Trip' : '➡️ One-Way'}</p>
                </div>
                <div className="summary-item">
                  <label>Journey Date(s)</label>
                  <p>
                    {bookingOrder.date}
                    {bookingOrder.journeyType === 'roundTrip' && bookingOrder.returnDate
                      ? ` (Return: ${bookingOrder.returnDate})`
                      : ''}
                  </p>
                </div>
                <div className="summary-item">
                  <label>Class & Seat Pref</label>
                  <p>{bookingOrder.travelClass} ({bookingOrder.seatPreference})</p>
                </div>
                <div className="summary-item">
                  <label>Passenger Name</label>
                  <p>{bookingOrder.passengerName}</p>
                </div>
                <div className="summary-item">
                  <label>Contact Details</label>
                  <p>{bookingOrder.phone}</p>
                  <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>{bookingOrder.email}</p>
                </div>
                <div className="summary-item">
                  <label>Meals Selected</label>
                  <p>{getMealsDisplay(bookingOrder.meals)}</p>
                </div>
                <div className="summary-item">
                  <label>Passengers</label>
                  <p>{bookingOrder.passengers} Passenger{bookingOrder.passengers > 1 ? 's' : ''}</p>
                </div>
              </div>
            </div>

            {/* Payment Method Selector */}
            <div className="payment-card">
              <div className="payment-card-title">
                <span>💳</span>
                <span>Choose Payment Option</span>
              </div>

              <div className="payment-methods-grid">
                <button
                  type="button"
                  className={`payment-method-btn ${paymentMethod === 'gpay' ? 'selected' : ''}`}
                  onClick={() => {
                    setPaymentMethod('gpay');
                    setErrors({});
                  }}
                >
                  <span className="pm-brand-badge gpay-badge">G</span>
                  <div>
                    <div>Google Pay</div>
                    <small style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>UPI ID, Mobile or QR</small>
                  </div>
                </button>

                <button
                  type="button"
                  className={`payment-method-btn ${paymentMethod === 'fampay' ? 'selected' : ''}`}
                  onClick={() => {
                    setPaymentMethod('fampay');
                    setErrors({});
                  }}
                >
                  <span className="pm-brand-badge fampay-badge">F</span>
                  <div>
                    <div>FamPay</div>
                    <small style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>@fam UPI, FamX or QR</small>
                  </div>
                </button>

                <button
                  type="button"
                  className={`payment-method-btn ${paymentMethod === 'qr' ? 'selected' : ''}`}
                  onClick={() => {
                    setPaymentMethod('qr');
                    setErrors({});
                  }}
                >
                  <span className="pm-icon">📲</span>
                  <div>
                    <div>Sample QR Scanner</div>
                    <small style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>Scan with GPay / FamPay</small>
                  </div>
                </button>

                <button
                  type="button"
                  className={`payment-method-btn ${paymentMethod === 'bank' ? 'selected' : ''}`}
                  onClick={() => {
                    setPaymentMethod('bank');
                    setErrors({});
                  }}
                >
                  <span className="pm-icon">🏦</span>
                  <div>
                    <div>Bank Accounts</div>
                    <small style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>Account / IFSC / NetBanking</small>
                  </div>
                </button>

                <button
                  type="button"
                  className={`payment-method-btn ${paymentMethod === 'card' ? 'selected' : ''}`}
                  onClick={() => {
                    setPaymentMethod('card');
                    setErrors({});
                  }}
                >
                  <span className="pm-icon">💳</span>
                  <div>
                    <div>Credit / Debit Card</div>
                    <small style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>Visa, MasterCard, RuPay</small>
                  </div>
                </button>
              </div>

              {/* Dynamic Payment Method Content */}
              <div className="payment-method-content">
                {paymentMethod === 'gpay' && (
                  <div>
                    <div className="pm-panel-header">
                      <div>
                        <h4 style={{ color: 'var(--primary)', fontSize: '0.98rem' }}>
                          Pay via Google Pay (GPay)
                        </h4>
                        <p style={{ fontSize: '0.8rem', color: 'var(--text-light)' }}>
                          Enter your Google Pay UPI ID or mobile number, or scan the sample QR code.
                        </p>
                      </div>
                      <button
                        type="button"
                        className="demo-fill-btn"
                        onClick={fillDemoGpay}
                      >
                        ✨ Use Demo GPay ID
                      </button>
                    </div>

                    <div className="form-group" style={{ marginBottom: '10px', marginTop: '12px' }}>
                      <label htmlFor="gpay-id">Google Pay UPI ID / Mobile Number</label>
                      <input
                        id="gpay-id"
                        type="text"
                        placeholder="e.g. 9876543210@okicici or yourname@oksbi"
                        value={gpayInput}
                        onChange={(e) => {
                          setGpayInput(e.target.value);
                          if (errors.gpayInput) setErrors({ ...errors, gpayInput: '' });
                        }}
                      />
                      {errors.gpayInput && <div className="form-error">{errors.gpayInput}</div>}
                    </div>

                    <div className="upi-handle-chips">
                      <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Quick handles:</span>
                      {['@okicici', '@oksbi', '@okaxis', '@okhdfcbank'].map((h) => (
                        <button
                          key={h}
                          type="button"
                          className="upi-chip"
                          onClick={() => applyGpayHandle(h)}
                        >
                          {h}
                        </button>
                      ))}
                    </div>

                    <div style={{ marginTop: '14px', borderTop: '1px dashed var(--border)', paddingTop: '12px' }}>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => setShowInlineGpayQr((prev) => !prev)}
                      >
                        {showInlineGpayQr ? 'Hide Sample QR Scanner' : '📲 Show Sample QR Scanner for Google Pay'}
                      </button>
                      {showInlineGpayQr && (
                        <div style={{ marginTop: '12px' }}>
                          <SampleQrScanner
                            amount={bookingOrder.totalFare}
                            trainName={bookingOrder.trainName}
                            trainNumber={bookingOrder.trainNumber}
                            preferredApp="Google Pay"
                            isProcessing={isProcessing}
                            onSimulateScanPay={handleQrScanPay}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {paymentMethod === 'fampay' && (
                  <div>
                    <div className="pm-panel-header">
                      <div>
                        <h4 style={{ color: 'var(--primary)', fontSize: '0.98rem' }}>
                          Pay via FamPay (FamX / @fam)
                        </h4>
                        <p style={{ fontSize: '0.8rem', color: 'var(--text-light)' }}>
                          Enter your FamPay UPI ID (@fam) or registered mobile number, or pay via sample QR.
                        </p>
                      </div>
                      <button
                        type="button"
                        className="demo-fill-btn"
                        onClick={fillDemoFampay}
                      >
                        ✨ Use Demo FamPay ID
                      </button>
                    </div>

                    <div className="form-group" style={{ marginBottom: '10px', marginTop: '12px' }}>
                      <label htmlFor="fampay-id">FamPay UPI ID / Mobile Number</label>
                      <input
                        id="fampay-id"
                        type="text"
                        placeholder="e.g. username@fam or 9876543210"
                        value={fampayInput}
                        onChange={(e) => {
                          setFampayInput(e.target.value);
                          if (errors.fampayInput) setErrors({ ...errors, fampayInput: '' });
                        }}
                      />
                      {errors.fampayInput && <div className="form-error">{errors.fampayInput}</div>}
                    </div>

                    <div className="upi-handle-chips">
                      <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>FamPay handle:</span>
                      <button
                        type="button"
                        className="upi-chip"
                        onClick={() => {
                          const base = (fampayInput.split('@')[0] || bookingOrder.phone || 'famuser').replace(/\s+/g, '');
                          setFampayInput(`${base}@fam`);
                          if (errors.fampayInput) setErrors({ ...errors, fampayInput: '' });
                        }}
                      >
                        @fam
                      </button>
                    </div>

                    <div style={{ marginTop: '14px', borderTop: '1px dashed var(--border)', paddingTop: '12px' }}>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => setShowInlineFampayQr((prev) => !prev)}
                      >
                        {showInlineFampayQr ? 'Hide Sample QR Scanner' : '📲 Show Sample QR Scanner for FamPay'}
                      </button>
                      {showInlineFampayQr && (
                        <div style={{ marginTop: '12px' }}>
                          <SampleQrScanner
                            amount={bookingOrder.totalFare}
                            trainName={bookingOrder.trainName}
                            trainNumber={bookingOrder.trainNumber}
                            preferredApp="FamPay"
                            isProcessing={isProcessing}
                            onSimulateScanPay={handleQrScanPay}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {paymentMethod === 'qr' && (
                  <SampleQrScanner
                    amount={bookingOrder.totalFare}
                    trainName={bookingOrder.trainName}
                    trainNumber={bookingOrder.trainNumber}
                    preferredApp="Google Pay"
                    isProcessing={isProcessing}
                    onSimulateScanPay={handleQrScanPay}
                  />
                )}

                {paymentMethod === 'bank' && (
                  <div>
                    <div className="pm-panel-header">
                      <div>
                        <h4 style={{ color: 'var(--primary)', fontSize: '0.98rem' }}>
                          Pay via Bank Account
                        </h4>
                        <p style={{ fontSize: '0.8rem', color: 'var(--text-light)' }}>
                          Pay directly from your bank account via Account/IFSC or Net Banking.
                        </p>
                      </div>
                      {bankMode === 'account' && (
                        <button
                          type="button"
                          className="demo-fill-btn"
                          onClick={fillDemoBank}
                        >
                          ✨ Fill Sample Account
                        </button>
                      )}
                    </div>

                    <div className="bank-mode-tabs">
                      <button
                        type="button"
                        className={`bank-mode-tab ${bankMode === 'account' ? 'active' : ''}`}
                        onClick={() => {
                          setBankMode('account');
                          setErrors({});
                        }}
                      >
                        🧾 Bank Account & IFSC
                      </button>
                      <button
                        type="button"
                        className={`bank-mode-tab ${bankMode === 'netbanking' ? 'active' : ''}`}
                        onClick={() => {
                          setBankMode('netbanking');
                          setErrors({});
                        }}
                      >
                        🌐 Instant Net Banking
                      </button>
                    </div>

                    <div className="form-group">
                      <label htmlFor="bank-select">Select Bank</label>
                      <select
                        id="bank-select"
                        value={selectedBank}
                        onChange={(e) => setSelectedBank(e.target.value)}
                      >
                        {BANK_OPTIONS.map((bank) => (
                          <option key={bank.name} value={bank.name}>
                            {bank.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    {bankMode === 'account' ? (
                      <>
                        <div className="form-group">
                          <label htmlFor="bank-holder">Account Holder Name</label>
                          <input
                            id="bank-holder"
                            type="text"
                            placeholder="e.g. Ramesh Kumar"
                            value={bankDetails.holderName}
                            onChange={(e) => {
                              setBankDetails({ ...bankDetails, holderName: e.target.value });
                              if (errors.holderName) setErrors({ ...errors, holderName: '' });
                            }}
                          />
                          {errors.holderName && <div className="form-error">{errors.holderName}</div>}
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                          <div className="form-group">
                            <label htmlFor="bank-account-no">Bank Account Number</label>
                            <input
                              id="bank-account-no"
                              type="text"
                              placeholder="9-18 digit account number"
                              value={bankDetails.accountNumber}
                              onChange={(e) => {
                                const cleaned = e.target.value.replace(/\D/g, '').slice(0, 18);
                                setBankDetails({ ...bankDetails, accountNumber: cleaned });
                                if (errors.accountNumber) setErrors({ ...errors, accountNumber: '' });
                              }}
                            />
                            {errors.accountNumber && <div className="form-error">{errors.accountNumber}</div>}
                          </div>

                          <div className="form-group">
                            <label htmlFor="bank-ifsc">IFSC Code</label>
                            <input
                              id="bank-ifsc"
                              type="text"
                              placeholder="e.g. SBIN0001234"
                              maxLength={11}
                              value={bankDetails.ifsc}
                              onChange={(e) => {
                                const cleaned = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 11);
                                setBankDetails({ ...bankDetails, ifsc: cleaned });
                                if (errors.ifsc) setErrors({ ...errors, ifsc: '' });
                              }}
                            />
                            {errors.ifsc && <div className="form-error">{errors.ifsc}</div>}
                          </div>
                        </div>
                      </>
                    ) : (
                      <p style={{ fontSize: '0.84rem', color: 'var(--text-light)', marginTop: '4px' }}>
                        You will be connected to <strong>{selectedBank}</strong>'s simulated Net Banking portal to authorize ₹{bookingOrder.totalFare} and book your seat immediately.
                      </p>
                    )}
                  </div>
                )}

                {paymentMethod === 'card' && (
                  <div>
                    <h4 style={{ color: 'var(--primary)', marginBottom: '12px', fontSize: '0.95rem' }}>
                      Enter Card Details
                    </h4>
                    <div className="form-group">
                      <label htmlFor="card-number">Card Number</label>
                      <input
                        id="card-number"
                        type="text"
                        placeholder="1234 5678 9012 3456"
                        value={cardDetails.number}
                        onChange={(e) => handleCardNumberChange(e.target.value)}
                        maxLength={19}
                      />
                      {errors.cardNumber && <div className="form-error">{errors.cardNumber}</div>}
                    </div>

                    <div className="form-group">
                      <label htmlFor="card-name">Cardholder Name</label>
                      <input
                        id="card-name"
                        type="text"
                        placeholder="Name on card"
                        value={cardDetails.name}
                        onChange={(e) => {
                          setCardDetails({ ...cardDetails, name: e.target.value });
                          if (errors.cardName) setErrors({ ...errors, cardName: '' });
                        }}
                      />
                      {errors.cardName && <div className="form-error">{errors.cardName}</div>}
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                      <div className="form-group">
                        <label htmlFor="card-expiry">Expiry (MM/YY)</label>
                        <input
                          id="card-expiry"
                          type="text"
                          placeholder="MM/YY"
                          value={cardDetails.expiry}
                          onChange={(e) => handleCardExpiryChange(e.target.value)}
                          maxLength={5}
                        />
                        {errors.cardExpiry && <div className="form-error">{errors.cardExpiry}</div>}
                      </div>

                      <div className="form-group">
                        <label htmlFor="card-cvv">CVV</label>
                        <input
                          id="card-cvv"
                          type="password"
                          placeholder="123"
                          value={cardDetails.cvv}
                          onChange={(e) => {
                            const val = e.target.value.replace(/\D/g, '').slice(0, 3);
                            setCardDetails({ ...cardDetails, cvv: val });
                            if (errors.cardCvv) setErrors({ ...errors, cardCvv: '' });
                          }}
                          maxLength={3}
                        />
                        {errors.cardCvv && <div className="form-error">{errors.cardCvv}</div>}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Column: Itemized Fare Card with GST */}
          <div>
            <div className="fare-breakdown-card">
              <div className="payment-card-title">
                <span>🧾</span>
                <span>Itemized Fare & GST</span>
              </div>

              <div className="fare-row">
                <span>Base Ticket Fare</span>
                <span>
                  ₹{bookingOrder.trainPrice} × {bookingOrder.passengers} passenger{bookingOrder.passengers > 1 ? 's' : ''}
                  {bookingOrder.journeyMultiplier === 2 ? ' × 2 (Round Trip)' : ''}
                </span>
              </div>
              <div className="fare-row" style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: '-4px' }}>
                <span>Total Ticket Fare</span>
                <span>₹{bookingOrder.baseFare}</span>
              </div>

              <div className="fare-row" style={{ marginTop: '6px' }}>
                <div>
                  <div>Catering / Food Addons</div>
                  <small style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                    {getMealsDisplay(bookingOrder.meals)}
                    {bookingOrder.mealFare > 0 && bookingOrder.journeyMultiplier === 2 ? ' (for 2 legs)' : ''}
                  </small>
                </div>
                <span>
                  {bookingOrder.mealFare > 0
                    ? `₹${bookingOrder.mealFare}`
                    : '₹0 (None)'}
                </span>
              </div>

              <div className="fare-row subtotal-row">
                <span>Subtotal (Tickets + Meals)</span>
                <span>₹{bookingOrder.subtotal}</span>
              </div>

              {/* GST Calculation Display */}
              <div className="fare-row gst-row">
                <div>
                  <div>Goods & Services Tax (GST)</div>
                  <small style={{ fontSize: '0.74rem', opacity: 0.85 }}>5% on railway passenger & catering charges</small>
                </div>
                <span>+ ₹{bookingOrder.gstAmount}</span>
              </div>

              {/* Total Row */}
              <div className="fare-row total-row">
                <span>Total Payable</span>
                <span className="total-price">₹{bookingOrder.totalFare}</span>
              </div>

              <div className="security-badge">
                <span style={{ fontSize: '1.2rem' }}>🔒</span>
                <div>
                  <strong>RailMate Demo Payment Gateway</strong>
                  <div style={{ fontSize: '0.76rem', opacity: 0.9 }}>GPay, FamPay, Bank & QR Ready • Seat books on pay</div>
                </div>
              </div>

              <button
                type="button"
                className={`btn ${isWaitlistBooking ? 'btn-waitlist' : 'btn-accent'}`}
                style={{ width: '100%', marginTop: '1.25rem', padding: '14px', fontSize: '1.05rem', fontWeight: 700 }}
                onClick={handlePayNow}
              >
                {paymentMethod === 'qr'
                  ? isWaitlistBooking
                    ? `📲 Confirm QR & Join Waitlist (₹${bookingOrder.totalFare})`
                    : `📲 Confirm QR Payment & Book Seat (₹${bookingOrder.totalFare})`
                  : isWaitlistBooking
                  ? `⏳ Pay ₹${bookingOrder.totalFare} & Join Waiting List`
                  : `✅ Pay ₹${bookingOrder.totalFare} & Book Seat`}
              </button>

              <button
                type="button"
                className="btn btn-outline"
                style={{ width: '100%', marginTop: '8px', padding: '10px', fontSize: '0.9rem' }}
                onClick={handleBackToBooking}
              >
                ← Back to Booking Details
              </button>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

export default Payment;
