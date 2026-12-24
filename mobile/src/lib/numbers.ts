/** Whole number ≥ 1, or null if the text isn't one. */
export function parsePositiveInt(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const value = Number(trimmed);
  return value >= 1 ? value : null;
}

/**
 * Non-negative decimal that accepts both "3.5" and "3,5" (Turkish keyboards use a comma).
 * Returns undefined when the text isn't a valid number.
 */
export function parseDecimal(text: string): number | undefined {
  const normalized = text.trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(normalized)) return undefined;
  return Number(normalized);
}
