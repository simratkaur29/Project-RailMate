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

  const subject = `RAILMATE Booking Confirmed — ${booking.trainName} (#${booking.trainNumber}) | PNR: ${pnr}`;

  const message = [
    `Hello ${booking.passengerName || 'Traveler'},`,
    '',
    'Your railway ticket with RAILMATE is confirmed! Here are your journey details:',
    '',
    `Booking ID: ${booking.id}`,
    `PNR Number: ${pnr}`,
    `Train: ${booking.trainName} (#${booking.trainNumber})`,
    `Route: ${booking.source} -> ${booking.destination}`,
    `Journey Type: ${isRoundTrip ? 'Round Trip' : 'One-Way'}`,
    `Journey Date: ${booking.date}${booking.returnDate ? ` (Return: ${booking.returnDate})` : ''}`,
    `Class & Seat: ${booking.travelClass} (${booking.seatPreference || 'No Preference'})`,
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
    to_email: booking.email || booking.userEmail || '',
    to_name: booking.passengerName || 'Traveler',
    subject,
    booking_id: booking.id,
    pnr,
    train_name: booking.trainName,
    train_number: booking.trainNumber,
    source: booking.source,
    destination: booking.destination,
    journey_date: booking.date,
    return_date: booking.returnDate || 'N/A',
    travel_class: booking.travelClass,
    seat_preference: booking.seatPreference || 'No Preference',
    passengers: String(booking.passengers || 1),
    meals: mealsList,
    total_fare: `Rs. ${booking.fare}`,
    message,
  };
}

/**
 * Checks whether EmailJS environment variables are configured.
 */
export function isEmailServiceConfigured() {
  const serviceId = import.meta.env.VITE_EMAILJS_SERVICE_ID?.trim();
  const templateId = import.meta.env.VITE_EMAILJS_TEMPLATE_ID?.trim();
  const publicKey = import.meta.env.VITE_EMAILJS_PUBLIC_KEY?.trim();
  return Boolean(serviceId && templateId && publicKey);
}

/**
 * Sends a booking confirmation email via EmailJS REST API (when configured).
 * Returns status metadata for loading, success, retry/error, or demo-preview fallback.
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

  const serviceId = import.meta.env.VITE_EMAILJS_SERVICE_ID?.trim();
  const templateId = import.meta.env.VITE_EMAILJS_TEMPLATE_ID?.trim();
  const publicKey = import.meta.env.VITE_EMAILJS_PUBLIC_KEY?.trim();

  if (!serviceId || !templateId || !publicKey) {
    // Brief delay so loading state is visible even without live EmailJS keys
    await new Promise((resolve) => setTimeout(resolve, 600));
    return {
      ok: false,
      configured: false,
      mode: 'unconfigured',
      error: 'EmailJS credentials are not configured in .env yet.',
      emailPreview: templateParams,
    };
  }

  try {
    const response = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        service_id: serviceId,
        template_id: templateId,
        user_id: publicKey,
        template_params: templateParams,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(errorText || `Email service returned status ${response.status}`);
    }

    return {
      ok: true,
      configured: true,
      mode: 'sent',
      error: null,
      emailPreview: templateParams,
    };
  } catch (err) {
    return {
      ok: false,
      configured: true,
      mode: 'error',
      error: err.message || 'Failed to send confirmation email.',
      emailPreview: templateParams,
    };
  }
}

