/**
 * Allocates realistic Indian Railways coach and berth/seat numbers
 * based on travel class, seat preference, and passenger count.
 */

const COACH_PREFIXES = {
  '1A': ['H1'],
  '2A': ['A1', 'A2', 'A3'],
  '3A': ['B1', 'B2', 'B3', 'B4', 'B5'],
  '3E': ['M1', 'M2', 'M3'],
  SL: ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7'],
  CC: ['C1', 'C2', 'C3', 'C4'],
  EC: ['E1', 'E2'],
  '2S': ['D1', 'D2', 'D3', 'D4'],
};

const BERTH_CYCLE_SLEEPER = [
  'LB', // 1
  'MB', // 2
  'UB', // 3
  'LB', // 4
  'MB', // 5
  'UB', // 6
  'SL', // 7
  'SU', // 8
];

const BERTH_CYCLE_2A = ['LB', 'UB', 'LB', 'UB', 'SL', 'SU'];
const BERTH_CYCLE_CHAIR = ['WS', 'MS', 'AS', 'AS', 'WS'];

const PREF_TO_CODE = {
  'Lower Berth': 'LB',
  'Middle Berth': 'MB',
  'Upper Berth': 'UB',
  'Side Lower': 'SL',
  Window: 'WS',
};

const CODE_LABELS = {
  LB: 'Lower Berth',
  MB: 'Middle Berth',
  UB: 'Upper Berth',
  SL: 'Side Lower',
  SU: 'Side Upper',
  WS: 'Window Seat',
  MS: 'Middle Seat',
  AS: 'Aisle Seat',
};

/**
 * Generates deterministic-looking coach & seat assignments for a confirmed booking.
 * @param {Object} params
 * @param {string} params.travelClass
 * @param {string} params.seatPreference
 * @param {number} params.passengers
 * @returns {{ coach: string, seats: Array<{ seatNumber: number, berthCode: string, berthLabel: string, label: string }>, summary: string }}
 */
export function allocateSeats({ travelClass = '3A', seatPreference = 'No Preference', passengers = 1 }) {
  const count = Math.max(1, Math.min(6, Number(passengers) || 1));
  const prefixes = COACH_PREFIXES[travelClass] || ['B1', 'B2', 'B3'];
  const coach = prefixes[Math.floor(Math.random() * prefixes.length)];

  const isChair = travelClass === 'CC' || travelClass === 'EC' || travelClass === '2S';
  const is2A = travelClass === '2A' || travelClass === '1A';
  const cycle = isChair ? BERTH_CYCLE_CHAIR : is2A ? BERTH_CYCLE_2A : BERTH_CYCLE_SLEEPER;
  const maxSeat = isChair ? 78 : is2A ? 46 : 72;

  const preferredCode = PREF_TO_CODE[seatPreference] || null;
  let startSeat = Math.floor(Math.random() * (maxSeat - count - 6)) + 1;

  // Align the first passenger's seat with the chosen preference if possible
  if (preferredCode) {
    for (let offset = 0; offset < cycle.length; offset++) {
      const candidate = startSeat + offset;
      const code = cycle[(candidate - 1) % cycle.length];
      if (code === preferredCode) {
        startSeat = candidate;
        break;
      }
    }
  }

  const seats = [];
  for (let i = 0; i < count; i++) {
    const seatNumber = ((startSeat + i - 1) % maxSeat) + 1;
    const berthCode = cycle[(seatNumber - 1) % cycle.length];
    const berthLabel = CODE_LABELS[berthCode] || berthCode;
    seats.push({
      seatNumber,
      berthCode,
      berthLabel,
      label: `${coach}-${seatNumber} (${berthCode})`,
    });
  }

  return {
    coach,
    seats,
    summary: seats.map((s) => s.label).join(', '),
  };
}
