/**
 * Utilidades puras compartidas (browser-safe) para normalización de texto y moneda.
 */

export function normalizeText(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
}

const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: "$",
  MXN: "$",
  COP: "$",
  PAB: "B/.",
  EUR: "€",
};

export function formatMoney(
  amount: number,
  currency = "USD",
  includeCode = true
): string {
  const code = currency.trim().toUpperCase() || "USD";
  const symbol = CURRENCY_SYMBOLS[code] ?? `${code} `;
  const formatted = amount.toFixed(2);
  if (!includeCode) {
    return `${symbol}${formatted}`;
  }
  return `${symbol}${formatted} ${code}`;
}

export function formatCompactPrice(amount: number, currency = "USD"): string {
  const code = currency.trim().toUpperCase() || "USD";
  const symbol = CURRENCY_SYMBOLS[code] ?? "";
  const formatted = Number.isInteger(amount) ? String(amount) : amount.toFixed(2);
  return symbol ? `${symbol}${formatted} ${code}` : `${formatted} ${code}`;
}
