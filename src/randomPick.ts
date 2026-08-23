/**
 * Picks a uniformly random element of `items`, using `roll` (defaults to
 * `Math.random`, injectable so callers can test deterministically).
 *
 * Clamped so a roll that lands on (or a hair past, from floating-point
 * rounding) 1 still returns the last element rather than reading past the
 * end of the array.
 */
export function pickRandom<T>(items: readonly T[], roll: () => number = Math.random): T {
  return items[Math.min(items.length - 1, Math.floor(roll() * items.length))];
}
