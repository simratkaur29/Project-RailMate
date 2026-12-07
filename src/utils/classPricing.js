/**
 * Shared class metadata and fare calculation helper.
 * Each train's `train.price` represents its lowest available class ("Starting From"),
 * and higher classes scale realistically relative to that baseline class.
 */
export const CLASS_METADATA = {
  '2S': { name: 'Second Sitting', multiplier: 0.55 },
  SL: { name: 'Sleeper', multiplier: 1.0 },
  CC: { name: 'AC Chair Car', multiplier: 1.65 },
  '3E': { name: 'AC 3 Economy', multiplier: 2.25 },
  '3A': { name: 'AC 3 Tier', multiplier: 2.55 },
  '2A': { name: 'AC 2 Tier', multiplier: 3.65 },
  EC: { name: 'Executive Chair Car', multiplier: 3.2 },
  '1A': { name: 'First AC', multiplier: 5.9 },
};

export function getClassMeta(classCode) {
  return CLASS_METADATA[classCode] || { name: classCode, multiplier: 1.0 };
}

/**
 * Computes the per-passenger fare for a specific class on a given train.
 * Guarantees the lowest available class on the train equals `train.price`,
 * and every higher class scales proportionally (rounded to nearest Rs. 5).
 */
export function getClassPrice(train, classCode) {
  if (!train || typeof train.price !== 'number') return 0;
  if (!classCode) return train.price;

  const classes = Array.isArray(train.classes) && train.classes.length > 0
    ? train.classes
    : [classCode];

  const multipliers = classes.map((c) => getClassMeta(c).multiplier);
  const baseMultiplier = Math.min(...multipliers);
  const targetMultiplier = getClassMeta(classCode).multiplier;

  if (targetMultiplier <= baseMultiplier) {
    return train.price;
  }

  const rawPrice = train.price * (targetMultiplier / baseMultiplier);
  return Math.round(rawPrice / 5) * 5;
}

/**
 * Returns an array of { code, name, price } for all classes of a train.
 */
export function getTrainClassPrices(train) {
  if (!train || !Array.isArray(train.classes)) return [];
  return train.classes.map((code) => ({
    code,
    name: getClassMeta(code).name,
    price: getClassPrice(train, code),
  }));
}
