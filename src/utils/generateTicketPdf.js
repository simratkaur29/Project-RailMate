import { jsPDF } from 'jspdf';

/**
 * Formats meal selection into a readable string for the e-ticket.
 */
function formatMeals(meals) {
  if (!meals) return 'None';
  const items = [];
  if (meals.breakfast) items.push('Breakfast');
  if (meals.lunch) items.push('Lunch / Dinner');
  return items.length > 0 ? items.join(', ') : 'None';
}

/**
 * Generates and downloads a formatted RAILMATE PDF e-ticket for a booking.
 * @param {Object} booking - Confirmed or saved booking object.
 */
export function generateTicketPdf(booking) {
  if (!booking) return;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;

  const primary = [18, 53, 91];     // #12355b
  const secondary = [29, 112, 162]; // #1d70a2
  const accent = [217, 119, 6];     // #d97706
  const darkText = [30, 41, 59];
  const mutedText = [100, 116, 139];
  const lightBg = [241, 245, 249];
  const borderCol = [203, 213, 225];
  const statusColor =
    booking.status === 'Cancelled'
      ? [220, 38, 38]
      : booking.status === 'Waitlisted'
      ? [234, 88, 12]
      : [22, 163, 74];

  // ---- Top Header Banner ----
  doc.setFillColor(...primary);
  doc.rect(0, 0, pageWidth, 34, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text('RAILMATE', margin, 15);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text('Electronic Reservation Slip (E-Ticket)', margin, 22);
  doc.text('Smart Railway Booking & Travel Assistant', margin, 27);

  // Status pill on top-right
  const statusLabel = (booking.status || 'Confirmed').toUpperCase();
  doc.setFillColor(...statusColor);
  doc.roundedRect(pageWidth - margin - 34, 10, 34, 10, 2, 2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(255, 255, 255);
  doc.text(statusLabel, pageWidth - margin - 17, 16.5, { align: 'center' });

  let y = 44;

  // ---- PNR / Booking ID / Date Strip ----
  doc.setFillColor(...lightBg);
  doc.setDrawColor(...borderCol);
  doc.roundedRect(margin, y, contentWidth, 18, 2, 2, 'FD');

  const pnr = booking.pnr || `RM${String(booking.id || '').replace(/\D/g, '').slice(-7) || '2480001'}`;
  const colW = contentWidth / 3;

  const drawMetaCell = (label, value, colIdx) => {
    const x = margin + colIdx * colW + 4;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...mutedText);
    doc.text(label.toUpperCase(), x, y + 6);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...primary);
    doc.text(String(value || 'N/A'), x, y + 13);
  };

  drawMetaCell('PNR Number', pnr, 0);
  drawMetaCell('Booking ID', booking.id || 'N/A', 1);
  drawMetaCell('Booked On', booking.bookedOn || new Date().toISOString().split('T')[0], 2);

  y += 26;

  // ---- Section Helper ----
  const drawSectionHeader = (title) => {
    doc.setFillColor(...secondary);
    doc.rect(margin, y, 3, 6, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...primary);
    doc.text(title, margin + 6, y + 4.8);
    y += 9;
  };

  const drawKeyValueGrid = (rows) => {
    const rowHeight = 12;
    const halfW = contentWidth / 2;

    for (let i = 0; i < rows.length; i += 2) {
      const left = rows[i];
      const right = rows[i + 1];

      doc.setDrawColor(...borderCol);
      doc.setFillColor(255, 255, 255);
      doc.rect(margin, y, contentWidth, rowHeight, 'FD');

      if (right) {
        doc.line(margin + halfW, y, margin + halfW, y + rowHeight);
      }

      // Left cell
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...mutedText);
      doc.text(left.label, margin + 3, y + 4.5);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(...darkText);
      doc.text(String(left.value || 'N/A'), margin + 3, y + 9.5);

      // Right cell
      if (right) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(...mutedText);
        doc.text(right.label, margin + halfW + 3, y + 4.5);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.5);
        doc.setTextColor(...darkText);
        doc.text(String(right.value || 'N/A'), margin + halfW + 3, y + 9.5);
      }

      y += rowHeight;
    }
    y += 7;
  };

  // ---- 1. Train & Journey Details ----
  drawSectionHeader('Train & Journey Details');

  const isRoundTrip = booking.journeyType === 'roundTrip' || booking.tripType === 'roundTrip';
  const journeyRows = [
    { label: 'Train Name & Number', value: `${booking.trainName} (#${booking.trainNumber})` },
    { label: 'Journey Type', value: isRoundTrip ? 'Round Trip' : 'One-Way' },
    { label: 'From Station', value: booking.source },
    { label: 'To Station', value: booking.destination },
    { label: 'Journey Date', value: booking.date || 'N/A' },
    {
      label: isRoundTrip ? 'Return Date' : 'Timings',
      value: isRoundTrip
        ? (booking.returnDate || 'As scheduled')
        : `${booking.departure || '--'} -> ${booking.arrival || '--'}`,
    },
  ];

  if (booking.duration) {
    journeyRows.push({ label: 'Duration', value: booking.duration });
    if (isRoundTrip) {
      journeyRows.push({
        label: 'Onward Timings',
        value: `${booking.departure || '--'} -> ${booking.arrival || '--'}`,
      });
    }
  }

  drawKeyValueGrid(journeyRows);

  // Return Train block if present
  if (isRoundTrip && booking.returnTrain) {
    drawSectionHeader('Return Train Details');
    drawKeyValueGrid([
      {
        label: 'Return Train',
        value: `${booking.returnTrain.trainName} (#${booking.returnTrain.trainNumber})`,
      },
      {
        label: 'Return Route',
        value: `${booking.returnTrain.source} -> ${booking.returnTrain.destination}`,
      },
      { label: 'Return Date', value: booking.returnDate || booking.returnTrain.date || 'N/A' },
      {
        label: 'Return Timings',
        value: `${booking.returnTrain.departure || '--'} -> ${booking.returnTrain.arrival || '--'}`,
      },
    ]);
  }

  // ---- 2. Passenger & Contact Details ----
  drawSectionHeader('Passenger & Accommodation Details');
  drawKeyValueGrid([
    { label: 'Primary Passenger', value: booking.passengerName },
    { label: 'Total Passengers', value: `${booking.passengers || 1} Passenger(s)` },
    { label: 'Travel Class', value: booking.travelClass },
    { label: 'Booked Seat / Berth', value: booking.seatSummary || booking.seatPreference || 'No Preference' },
    { label: 'Email Address', value: booking.email || booking.userEmail || 'N/A' },
    { label: 'Mobile Number', value: booking.phone || 'N/A' },
  ]);

  // ---- 3. Catering & Fare Breakdown ----
  drawSectionHeader('Fare & Payment Summary');
  const fareRows = [
    { label: 'Selected Meals', value: formatMeals(booking.meals) },
    { label: 'Payment Mode', value: booking.paymentMethod || 'Confirmed Online' },
    { label: 'Base Ticket Fare', value: `Rs. ${booking.baseFare ?? booking.fare ?? 0}` },
    { label: 'Meal Charges', value: `Rs. ${booking.mealFare ?? 0}` },
    { label: 'GST (5%)', value: `Rs. ${booking.gstAmount ?? 0}` },
    { label: 'Total Amount Paid', value: `Rs. ${booking.fare ?? 0}` },
  ];
  if (booking.transactionId) {
    fareRows.push({ label: 'Transaction Reference', value: booking.transactionId });
  }
  if (booking.refundStatus) {
    fareRows.push({ label: 'Refund Status', value: booking.refundStatus });
  }
  drawKeyValueGrid(fareRows);

  // ---- Highlighted Total Bar ----
  doc.setFillColor(...primary);
  doc.roundedRect(margin, y, contentWidth, 12, 2, 2, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('TOTAL FARE PAID', margin + 5, y + 7.5);
  doc.setTextColor(...accent);
  doc.setFillColor(255, 255, 255);
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(11.5);
  doc.text(`Rs. ${booking.fare ?? 0}`, pageWidth - margin - 5, y + 7.5, { align: 'right' });

  y += 20;

  // ---- Important Travel Instructions ----
  doc.setFillColor(254, 249, 235);
  doc.setDrawColor(251, 191, 36);
  doc.roundedRect(margin, y, contentWidth, 26, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(146, 64, 14);
  doc.text('Important Travel Information:', margin + 4, y + 6);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(...darkText);
  doc.text('1. Carry a valid original photo ID proof (Aadhaar, Passport, PAN, Voter ID, or Driving License).', margin + 4, y + 12);
  doc.text('2. Arrive at the boarding station at least 30 minutes prior to scheduled departure.', margin + 4, y + 17);
  doc.text('3. Railway Helpline: 139  |  RPF Security Helpline: 182  |  IRCTC Care: 14646', margin + 4, y + 22);

  // ---- Footer ----
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8);
  doc.setTextColor(...mutedText);
  doc.text(
    'Generated by RAILMATE — This is a computer-generated electronic reservation slip.',
    pageWidth / 2,
    287,
    { align: 'center' }
  );

  const safeId = String(booking.id || 'Ticket').replace(/[^a-zA-Z0-9_-]/g, '');
  doc.save(`RAILMATE_Ticket_${safeId}.pdf`);
}

