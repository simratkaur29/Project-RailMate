import emailjs from '@emailjs/browser';

const EMAILJS_STORAGE_KEY = 'railmate_emailjs_config';

/**
 * Builds the plain-text email content and EmailJS template parameters for a confirmed booking.
 */
export function buildBookingEmailPayload(booking) {
  const pnr = booking.pnr || `RM${String(booking.id || '').replace(/\D/g, '').slice(-7) || '2480001'}`;
  const isRoundTrip = booking.journeyType === 'roundTrip' || booking.tripType === 'roundTrip';
  const mealsList = booking.meals
    ? [booking.meals.breakfast ? 'Breakfast' : null, booking.meals.lunch ? 'Lunch / Dinner' : null]
        .filter(Boolean)
        .join(', ') || 'None'
    : 'None';

  const recipientEmail = booking.email || booking.userEmail || '';
  const recipientName = booking.passengerName || 'Traveler';
  const subject =
    booking.status === 'Waitlisted'
      ? `RAILMATE Waiting List Reserved — ${booking.trainName} (#${booking.trainNumber}) | PNR: ${pnr}`
      : `RAILMATE Booking Confirmed — ${booking.trainName} (#${booking.trainNumber}) | PNR: ${pnr}`;

  const message = [
    `Hello ${recipientName},`,
    '',
    booking.status === 'Waitlisted'
      ? 'Your railway Waiting List ticket with RAILMATE is reserved! Here are your journey details:'
      : 'Your railway ticket with RAILMATE is confirmed! Here are your journey details:',
    '',
    `Booking ID: ${booking.id}`,
    `PNR Number: ${pnr}`,
    `Train: ${booking.trainName} (#${booking.trainNumber})`,
    `Route: ${booking.source} -> ${booking.destination}`,
    `Journey Type: ${isRoundTrip ? 'Round Trip' : 'One-Way'}`,
    `Journey Date: ${booking.date}${booking.returnDate ? ` (Return: ${booking.returnDate})` : ''}`,
    `Class & Seat: ${booking.travelClass} (${booking.seatSummary || booking.seatPreference || 'No Preference'})`,
    `Payment Mode: ${booking.paymentMethod || 'Confirmed Online'}`,
    `Passengers: ${booking.passengers || 1}`,
    `Meals: ${mealsList}`,
    `Total Amount Paid: Rs. ${booking.fare}`,
    '',
    'Please carry a valid original photo ID during your journey and arrive 30 minutes before departure.',
    '',
    'Have a safe and pleasant journey!',
    'Team RAILMATE',
  ].join('\n');

  return {
    to_email: recipientEmail,
    email: recipientEmail,
    to_name: recipientName,
    name: recipientName,
    subject,
    title: subject,
    booking_id: booking.id,
    pnr,
    train_name: booking.trainName,
    train_number: booking.trainNumber,
    source: booking.source,
    destination: booking.destination,
    journey_date: booking.date,
    return_date: booking.returnDate || 'N/A',
    travel_class: booking.travelClass,
    seat_preference: booking.seatSummary || booking.seatPreference || 'No Preference',
    payment_method: booking.paymentMethod || 'Confirmed Online',
    passengers: String(booking.passengers || 1),
    meals: mealsList,
    total_fare: `Rs. ${booking.fare}`,
    message,
  };
}

/**
 * Reads EmailJS credentials from Vite env vars first, then localStorage fallback.
 */
export function getEmailConfig() {
  const envServiceId = import.meta.env.VITE_EMAILJS_SERVICE_ID?.trim() || '';
  const envTemplateId = import.meta.env.VITE_EMAILJS_TEMPLATE_ID?.trim() || '';
  const envPublicKey = import.meta.env.VITE_EMAILJS_PUBLIC_KEY?.trim() || '';

  if (envServiceId && envTemplateId && envPublicKey) {
    return {
      serviceId: envServiceId,
      templateId: envTemplateId,
      publicKey: envPublicKey,
      source: 'env',
    };
  }

  try {
    const saved = JSON.parse(localStorage.getItem(EMAILJS_STORAGE_KEY) || '{}');
    return {
      serviceId: saved.serviceId?.trim() || '',
      templateId: saved.templateId?.trim() || '',
      publicKey: saved.publicKey?.trim() || '',
      source: 'localStorage',
    };
  } catch {
    return { serviceId: '', templateId: '', publicKey: '', source: 'none' };
  }
}

export function saveEmailConfig({ serviceId, templateId, publicKey }) {
  localStorage.setItem(
    EMAILJS_STORAGE_KEY,
    JSON.stringify({
      serviceId: (serviceId || '').trim(),
      templateId: (templateId || '').trim(),
      publicKey: (publicKey || '').trim(),
    })
  );
}

export function clearEmailConfig() {
  localStorage.removeItem(EMAILJS_STORAGE_KEY);
}

/**
 * Checks whether EmailJS credentials are configured (via .env or saved UI settings).
 */
export function isEmailServiceConfigured() {
  const { serviceId, templateId, publicKey } = getEmailConfig();
  return Boolean(serviceId && templateId && publicKey);
}

/**
 * Sends a booking confirmation email via @emailjs/browser.
 * Returns status metadata for loading, success, retry/error, or setup fallback.
 */
export async function sendBookingEmail(booking) {
  const templateParams = buildBookingEmailPayload(booking);

  if (!templateParams.to_email) {
    return {
      ok: false,
      configured: isEmailServiceConfigured(),
      mode: 'error',
      error: 'No passenger email address was provided for this booking.',
      emailPreview: templateParams,
    };
  }

  const { serviceId, templateId, publicKey } = getEmailConfig();

  if (!serviceId || !templateId || !publicKey) {
    await new Promise((resolve) => setTimeout(resolve, 400));
    return {
      ok: false,
      configured: false,
      mode: 'unconfigured',
      error: 'EmailJS credentials are not configured yet.',
      emailPreview: templateParams,
    };
  }

  try {
    await emailjs.send(serviceId, templateId, templateParams, { publicKey });

    return {
      ok: true,
      configured: true,
      mode: 'sent',
      error: null,
      emailPreview: templateParams,
    };
  } catch (err) {
    const errMsg = err?.text || err?.message || 'Failed to send confirmation email.';
    return {
      ok: false,
      configured: true,
      mode: 'error',
      error: errMsg,
      emailPreview: templateParams,
    };
  }
}
