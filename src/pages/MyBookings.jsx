import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { selectUser } from '../store/userSlice';
import { generateTicketPdf } from '../utils/generateTicketPdf';
import { sendBookingEmail, isEmailServiceConfigured } from '../utils/sendBookingEmail';
import { useToast } from '../context/ToastContext';
import EmailJsSetupCard from '../components/EmailJsSetupCard';
import '../styles/profile.css';

function MyBookings({ user: propUser }) {
  const navigate = useNavigate();
  const reduxUser = useSelector(selectUser);
  const user = propUser !== undefined ? propUser : reduxUser;
  const [bookings, setBookings] = useState([]);
  const [sendingEmailId, setSendingEmailId] = useState(null);
  const [pendingEmailBooking, setPendingEmailBooking] = useState(null);
  const [showEmailSetup, setShowEmailSetup] = useState(false);
  const [refundModal, setRefundModal] = useState(null); // { step: 'confirm' | 'refunded', booking }
  const toastCtx = useToast();
  const showToast = toastCtx?.showToast;

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }
    const saved = JSON.parse(localStorage.getItem('railmate_bookings') || '[]');
    const userBookings = saved.filter(
      (b) => !b.userEmail || b.userEmail === user.email || b.email === user.email
    );
    setBookings(userBookings);
  }, [user, navigate]);

  const computeRefundEtaDate = () => {
    const eta = new Date();
    eta.setDate(eta.getDate() + 2);
    return eta.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  const openCancelModal = (booking) => {
    setRefundModal({ step: 'confirm', booking });
  };

  const confirmCancelAndRefund = () => {
    if (!refundModal?.booking) return;
    const target = refundModal.booking;
    const isPaid = target.paymentStatus === 'Paid' || Boolean(target.paymentMethod) || Number(target.fare) > 0;
    const etaDate = computeRefundEtaDate();
    const refundId = 'RFD' + Date.now().toString().slice(-8);
    const refundAccount = target.paymentMethod || 'Original Payment Account';

    const cancellationFields = {
      status: 'Cancelled',
      cancelledOn: new Date().toISOString().split('T')[0],
      ...(isPaid
        ? {
            refundId,
            refundAmount: target.fare,
            refundAccount,
            refundEtaDate: etaDate,
            refundStatus: `Refund of ₹${target.fare} initiated — transfers within 2 days`,
          }
        : {}),
    };

    const allSaved = JSON.parse(localStorage.getItem('railmate_bookings') || '[]');
    const updated = allSaved.map((b) =>
      b.id === target.id ? { ...b, ...cancellationFields } : b
    );
    localStorage.setItem('railmate_bookings', JSON.stringify(updated));

    const updatedBooking = { ...target, ...cancellationFields };
    setBookings((prev) =>
      prev.map((b) => (b.id === target.id ? updatedBooking : b))
    );

    if (showToast) {
      showToast(
        isPaid
          ? `Booking ${target.id} cancelled. Refund of ₹${target.fare} will be transferred within 2 days.`
          : `Booking ${target.id} has been cancelled.`,
        'warning'
      );
    }

    if (isPaid) {
      setRefundModal({ step: 'refunded', booking: updatedBooking });
    } else {
      setRefundModal(null);
    }
  };

  const handleDownloadPdf = (booking) => {
    generateTicketPdf(booking);
    if (showToast) {
      showToast(`Ticket PDF downloaded for ${booking.id}`, 'success');
    }
  };

  const handleEmailTicket = async (booking) => {
    setSendingEmailId(booking.id);
    const result = await sendBookingEmail(booking);
    setSendingEmailId(null);

    if (result.ok) {
      setPendingEmailBooking(null);
      setShowEmailSetup(false);
      if (showToast) {
        showToast(`Ticket email sent to ${result.emailPreview.to_email}`, 'success');
      }
    } else if (result.mode === 'unconfigured') {
      setPendingEmailBooking(booking);
      setShowEmailSetup(true);
      if (showToast) {
        showToast('Enter your EmailJS keys below to send the ticket email.', 'info');
      }
    } else {
      setPendingEmailBooking(booking);
      setShowEmailSetup(true);
      if (showToast) {
        showToast(`Could not send email: ${result.error}`, 'error');
      }
    }
  };

  if (!user) return null;

  return (
    <main className="bookings-page">
      <div className="page-header">
        <h1>🎫 My Bookings</h1>
        <p>View and manage your one-way and round-trip train bookings</p>
      </div>

      <div className="container">
        {!isEmailServiceConfigured() && !showEmailSetup && (
          <div className="email-status-banner email-warning" style={{ marginBottom: '1.25rem' }}>
            <div>
              <strong>📧 EmailJS not connected yet</strong> — Connect your <code>emailjs.com</code> keys to email tickets directly to your inbox.
            </div>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => setShowEmailSetup(true)}
            >
              ⚙️ Connect EmailJS
            </button>
          </div>
        )}

        {showEmailSetup && (
          <div style={{ marginBottom: '1.5rem' }}>
            <EmailJsSetupCard
              submitLabel={pendingEmailBooking ? `💾 Save & Email Ticket (${pendingEmailBooking.id})` : '💾 Save EmailJS Keys'}
              onSaved={() => {
                setShowEmailSetup(false);
                if (pendingEmailBooking) {
                  handleEmailTicket(pendingEmailBooking);
                } else if (showToast) {
                  showToast('EmailJS keys saved! Click "Email Ticket" on any booking to send.', 'success');
                }
              }}
              onCancel={() => {
                setShowEmailSetup(false);
                setPendingEmailBooking(null);
              }}
            />
          </div>
        )}

        <div className="bookings-list">
          {bookings.length === 0 ? (
            <div className="empty-state">
              <div className="icon">🎫</div>
              <h3>No bookings yet</h3>
              <p>Search for trains across India and book your journey!</p>
              <button
                className="btn btn-primary"
                style={{ marginTop: '1rem' }}
                onClick={() => navigate('/trains')}
              >
                Search Trains
              </button>
            </div>
          ) : (
            bookings.map((booking) => {
              const isRound = booking.tripType === 'roundTrip' && booking.returnTrain;

              return (
                <div key={booking.id} className="booking-item card">
                  <div className="booking-item-header">
                    <div>
                      <div className="booking-train">{booking.trainName}</div>
                      <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                        Train #{booking.trainNumber}
                        {isRound && (
                          <span style={{ marginLeft: '8px', color: 'var(--secondary)' }}>
                            • Return: {booking.returnTrain.trainName} (#{booking.returnTrain.trainNumber})
                          </span>
                        )}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                      <span className={`badge ${isRound ? 'badge-accent' : 'badge-primary'}`}>
                        {isRound ? '🔄 Round Trip' : '➡️ One Way'}
                      </span>
                      <span
                        className={`badge ${
                          booking.status === 'Confirmed'
                            ? 'badge-success'
                            : booking.status === 'Waitlisted'
                            ? 'badge-waitlist'
                            : 'badge-error'
                        }`}
                      >
                        {booking.status === 'Waitlisted'
                          ? `⏳ Waitlisted${booking.waitlistNumber ? ` (${booking.waitlistNumber})` : ''}`
                          : booking.status}
                      </span>
                    </div>
                  </div>

                  {/* Booking Details */}
                  <div className="booking-item-details">
                    <div className="detail"><label>Booking ID</label><p>{booking.id}</p></div>
                    <div className="detail"><label>Source</label><p>{booking.source}</p></div>
                    <div className="detail"><label>Destination</label><p>{booking.destination}</p></div>
                    <div className="detail">
                      <label>Journey Type</label>
                      <p>{booking.journeyType === 'roundTrip' ? '🔄 Round Trip' : '➡️ One-Way'}</p>
                    </div>
                    <div className="detail">
                      <label>Date</label>
                      <p>
                        {booking.date}
                        {booking.returnDate ? ` (Return: ${booking.returnDate})` : ''}
                      </p>
                    </div>
                    <div className="detail"><label>Passenger</label><p>{booking.passengerName}</p></div>
                    <div className="detail"><label>Class</label><p>{booking.travelClass}</p></div>
                    {booking.seatSummary && (
                      <div className="detail">
                        <label>{booking.status === 'Waitlisted' ? 'Waitlist Status' : 'Booked Seat(s)'}</label>
                        <p style={{ fontWeight: 700, color: booking.status === 'Waitlisted' ? '#c2410c' : '#15803d' }}>
                          {booking.seatSummary}
                        </p>
                      </div>
                    )}
                    {booking.paymentMethod && (
                      <div className="detail"><label>Payment Mode</label><p>{booking.paymentMethod}</p></div>
                    )}
                    {booking.baseFare && (
                      <div className="detail"><label>Base Fare</label><p>₹{booking.baseFare}</p></div>
                    )}
                    <div className="detail">
                      <label>Meals</label>
                      <p>
                        {booking.meals
                          ? [
                              booking.meals.breakfast ? 'Breakfast' : null,
                              booking.meals.lunch ? 'Lunch' : null,
                            ].filter(Boolean).join(', ') || 'None'
                          : 'None'}
                        {booking.mealFare > 0 ? ` (₹${booking.mealFare})` : ''}
                      </p>
                    </div>
                    {booking.gstAmount ? (
                      <div className="detail"><label>GST (5%)</label><p style={{ color: 'var(--secondary)' }}>+ ₹{booking.gstAmount}</p></div>
                    ) : null}
                    <div className="detail"><label>Total Paid</label><p style={{ fontWeight: 700, color: 'var(--primary)' }}>₹{booking.fare}</p></div>
                  </div>

                  {/* Return Journey Details (if Round Trip) */}
                  {isRound && (
                    <div
                      style={{
                        marginTop: '12px',
                        padding: '10px 14px',
                        borderRadius: '6px',
                        background: 'rgba(29, 112, 162, 0.05)',
                        border: '1px solid rgba(29, 112, 162, 0.15)',
                      }}
                    >
                      <div style={{ fontWeight: 600, color: 'var(--secondary)', fontSize: '0.88rem', marginBottom: '8px' }}>
                        🔄 Return Journey Details
                      </div>
                      <div className="booking-item-details">
                        <div className="detail">
                          <label>Return Train</label>
                          <p>{booking.returnTrain.trainName} (#{booking.returnTrain.trainNumber})</p>
                        </div>
                        <div className="detail">
                          <label>Return Route</label>
                          <p>{booking.returnTrain.source} → {booking.returnTrain.destination}</p>
                        </div>
                        <div className="detail">
                          <label>Return Date</label>
                          <p>{booking.returnDate || booking.returnTrain.date}</p>
                        </div>
                        <div className="detail">
                          <label>Timings</label>
                          <p>{booking.returnTrain.departure} → {booking.returnTrain.arrival}</p>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Refund Status Notice on Cancelled Paid Bookings */}
                  {booking.status === 'Cancelled' && (booking.refundStatus || Number(booking.fare) > 0) && (
                    <div className="refund-inline-banner">
                      <div>
                        <strong>💸 Refund Initiated:</strong> Your refund of{' '}
                        <strong>₹{booking.refundAmount || booking.fare}</strong> will be transferred to your account (
                        {booking.refundAccount || booking.paymentMethod || 'Original Payment Account'}) within{' '}
                        <strong>2 days</strong>
                        {booking.refundEtaDate ? ` (by ${booking.refundEtaDate})` : ''}.
                      </div>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline"
                        onClick={() => setRefundModal({ step: 'refunded', booking })}
                      >
                        View Refund Popup
                      </button>
                    </div>
                  )}

                  <div className="booking-item-footer">
                    <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                      Booked on: {booking.bookedOn}
                      {booking.pnr ? ` • PNR: ${booking.pnr}` : ''}
                    </span>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      <button
                        className="btn btn-primary btn-sm"
                        onClick={() => handleDownloadPdf(booking)}
                      >
                        📄 Download PDF
                      </button>
                      <button
                        className="btn btn-outline btn-sm"
                        onClick={() => handleEmailTicket(booking)}
                        disabled={sendingEmailId === booking.id}
                      >
                        {sendingEmailId === booking.id ? '⏳ Sending...' : '📧 Email Ticket'}
                      </button>
                      {(booking.status === 'Confirmed' || booking.status === 'Waitlisted') && (
                        <button className="btn btn-danger btn-sm" onClick={() => openCancelModal(booking)}>
                          Cancel Booking
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Cancellation & 2-Day Refund Popup Modal */}
      {refundModal && (
        <div
          className="refund-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="refund-modal-title"
          onClick={() => setRefundModal(null)}
        >
          <div className="refund-modal-card" onClick={(e) => e.stopPropagation()}>
            {refundModal.step === 'confirm' ? (
              <>
                <div className="refund-modal-icon confirm-icon">⚠️</div>
                <h2 id="refund-modal-title">Cancel Ticket & Request Refund?</h2>
                <p className="refund-modal-sub">
                  You are about to cancel booking <strong>{refundModal.booking.id}</strong> for{' '}
                  <strong>{refundModal.booking.trainName}</strong>.
                </p>

                <div className="refund-details-box">
                  <div><span>PNR Number</span><strong>{refundModal.booking.pnr || 'N/A'}</strong></div>
                  <div><span>Amount Paid</span><strong>₹{refundModal.booking.fare}</strong></div>
                  <div>
                    <span>Refund Destination</span>
                    <strong>{refundModal.booking.paymentMethod || 'Original Payment Account'}</strong>
                  </div>
                  <div><span>Refund Timeline</span><strong>Within 2 Days</strong></div>
                </div>

                <div className="refund-modal-actions">
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => setRefundModal(null)}
                  >
                    Keep Ticket
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={confirmCancelAndRefund}
                  >
                    Cancel & Initiate Refund
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="refund-modal-icon success-icon">💸</div>
                <h2 id="refund-modal-title">Cancellation Confirmed — Refund Initiated!</h2>
                <p className="refund-modal-highlight">
                  Your refund of <strong>₹{refundModal.booking.refundAmount || refundModal.booking.fare}</strong> will be transferred to your account within <strong>2 days</strong>.
                </p>

                <div className="refund-details-box">
                  <div>
                    <span>Refund Reference</span>
                    <strong>{refundModal.booking.refundId || `RFD${String(refundModal.booking.id).slice(-6)}`}</strong>
                  </div>
                  <div>
                    <span>Booking ID</span>
                    <strong>{refundModal.booking.id}</strong>
                  </div>
                  <div>
                    <span>Account / Mode</span>
                    <strong>
                      {refundModal.booking.refundAccount ||
                        refundModal.booking.paymentMethod ||
                        'Original Payment Account'}
                    </strong>
                  </div>
                  <div>
                    <span>Expected Transfer By</span>
                    <strong>{refundModal.booking.refundEtaDate || computeRefundEtaDate()} (Within 2 Days)</strong>
                  </div>
                </div>

                <div className="refund-modal-actions">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => setRefundModal(null)}
                  >
                    Got It
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </main>
  );
}

export default MyBookings;
