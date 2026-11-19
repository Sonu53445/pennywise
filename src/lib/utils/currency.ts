/**
 * Safe currency and monetary utilities for Indian Rupee (INR ₹)
 * Performs precision-safe integer/decimal arithmetic to avoid IEEE-754 floating-point errors.
 */

export function toCents(amount: number | string): number {
  const num = typeof amount === 'string' ? parseFloat(amount) : amount;
  if (isNaN(num)) return 0;
  return Math.round(num * 100);
}

export function fromCents(cents: number): number {
  return Math.round(cents) / 100;
}

export function addMoney(a: number, b: number): number {
  return fromCents(toCents(a) + toCents(b));
}

export function subtractMoney(a: number, b: number): number {
  return fromCents(toCents(a) - toCents(b));
}

export function multiplyMoney(amount: number, factor: number): number {
  return fromCents(Math.round(toCents(amount) * factor));
}

/**
 * Formats a number into Indian Rupee representation (e.g. ₹1,24,500.00 or ₹350)
 */
export function formatINR(amount: number, showDecimals: boolean = false): string {
  const safeAmount = isNaN(amount) ? 0 : amount;
  const isNegative = safeAmount < 0;
  const absVal = Math.abs(safeAmount);

  const formatted = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(absVal);

  return isNegative ? `-${formatted}` : formatted;
}

/**
 * Compact Indian currency format for cards & charts (e.g., ₹1.5K, ₹2.4L)
 */
export function formatCompactINR(amount: number): string {
  const safeAmount = isNaN(amount) ? 0 : amount;
  const absVal = Math.abs(safeAmount);
  const sign = safeAmount < 0 ? '-' : '';

  if (absVal >= 10000000) {
    return `${sign}₹${(absVal / 10000000).toFixed(1)}Cr`;
  }
  if (absVal >= 100000) {
    return `${sign}₹${(absVal / 100000).toFixed(1)}L`;
  }
  if (absVal >= 1000) {
    return `${sign}₹${(absVal / 1000).toFixed(1)}k`;
  }
  return `${sign}₹${absVal}`;
}
