/** Money is always an integer number of paise. Floats never touch prices. */
export type Paise = number;

export function assertPaise(value: number): Paise {
  if (!Number.isSafeInteger(value) || value < 0) throw new RangeError(`Not a valid paise amount: ${value}`);
  return value;
}

export function lineTotal(unitPrice: Paise, quantity: number): Paise {
  if (!Number.isInteger(quantity) || quantity < 1) throw new RangeError(`Invalid quantity: ${quantity}`);
  return assertPaise(assertPaise(unitPrice) * quantity);
}

export function formatINR(value: Paise): string {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(assertPaise(value) / 100);
}
