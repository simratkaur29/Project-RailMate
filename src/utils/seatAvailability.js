/**
 * Deterministic Seat Availability & Waiting List (WL) calculator for RailMate.
 * Computes AVAILABLE seat counts or WL numbers per train, travel class, and date,
 * factoring in active confirmed/waitlisted bookings stored in localStorage.
 */

function hashSeed(str) {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function getTodayIsoDate() {
  const today = new Date();
  const y = today.getFullYear();
  const m = String(today.getMonth() + 1).padStart(2, '0');
  const d = String(today.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysIso(dateStr, offsetDays) {
  const base = dateStr ? new Date(`${dateStr}T00:00:00`) : new Date();
  if (Number.isNaN(base.getTime())) {
    const fallback = new Date();
    fallback.setDate(fallback.getDate() + offsetDays);
    return fallback.toISOString().split('T')[0];
  }
  base.setDate(base.getDate() + offsetDays);
  const y = base.getFullYear();
  const m = String(base.getMonth() + 1).padStart(2, '0');
  const d = String(base.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatShortDate(dateStr) {
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
  });
}

function getLocalBookedCounts(trainNumber, travelClass, dateStr) {
  try {
    const saved = JSON.parse(localStorage.getItem('railmate_bookings') || '[]');
    let confirmedSeats = 0;
    let waitlistedSeats = 0;
    for (const b of saved) {
      if (
        String(b.trainNumber) === String(trainNumber) &&
        b.travelClass === travelClass &&
        b.date === dateStr
      ) {
        const count = Number(b.passengers) || 1;
        if (b.status === 'Confirmed') confirmedSeats += count;
        else if (b.status === 'Waitlisted') waitlistedSeats += count;
      }
    }
    return { confirmedSeats, waitlistedSeats };
  } catch {
    return { confirmedSeats: 0, waitlistedSeats: 0 };
  }
}

/**
 * Returns seat availability or Waiting List status for a train, class, and date.
 */
export function getTrainAvailability(train, travelClass, dateStr, passengerCount = 1) {
  const effectiveClass = travelClass || train?.classes?.[0] || 'SL';
  const effectiveDate = dateStr || getTodayIsoDate();
  const trainNo = String(train?.number || train?.id || '12000');

  const seed = hashSeed(`${trainNo}|${effectiveClass}|${effectiveDate}`);
  const { confirmedSeats, waitlistedSeats } = getLocalBookedCounts(
    trainNo,
    effectiveClass,
    effectiveDate
  );

  // ~55% of train/class/date combinations have confirmed seats, ~45% are on Waiting List
  const bucket = seed % 100;
  const isInitiallyWaitlisted = bucket >= 55;

  if (!isInitiallyWaitlisted) {
    const baseAvailable = (seed % 42) + 4; // 4 to 45 seats
    const remaining = baseAvailable - confirmedSeats;

    if (remaining >= passengerCount) {
      return {
        date: effectiveDate,
        travelClass: effectiveClass,
        status: 'AVAILABLE',
        label: `AVAILABLE-${remaining}`,
        shortLabel: `AVL ${remaining}`,
        availableSeats: remaining,
        wlNumber: 0,
        canBookNow: true,
        isWaitlist: false,
      };
    }

    // Seats ran out from local bookings -> spills into Waiting List
    const wlNum = Math.max(1, 1 - remaining + waitlistedSeats);
    return {
      date: effectiveDate,
      travelClass: effectiveClass,
      status: 'WL',
      label: `WL ${wlNum}`,
      shortLabel: `WL ${wlNum}`,
      availableSeats: 0,
      wlNumber: wlNum,
      canBookNow: false,
      isWaitlist: true,
    };
  }

  const baseWl = (seed % 85) + 6; // WL 6 to WL 90
  const currentWl = baseWl + waitlistedSeats;

  return {
    date: effectiveDate,
    travelClass: effectiveClass,
    status: 'WL',
    label: `WL ${currentWl}`,
    shortLabel: `WL ${currentWl}`,
    availableSeats: 0,
    wlNumber: currentWl,
    canBookNow: false,
    isWaitlist: true,
  };
}

/**
 * Returns availability across 4 consecutive days starting from startDate (or today).
 */
export function getUpcomingAvailability(train, travelClass, startDate, days = 4, passengerCount = 1) {
  const baseDate = startDate || getTodayIsoDate();
  const results = [];
  for (let i = 0; i < days; i++) {
    const d = addDaysIso(baseDate, i);
    results.push({
      ...getTrainAvailability(train, travelClass, d, passengerCount),
      formattedDate: formatShortDate(d),
    });
  }
  return results;
}
