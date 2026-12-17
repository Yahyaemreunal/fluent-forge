/** Generates a collision-safe unique ID across browsers and non-secure contexts. */
export function generateId(prefix?: string): string {
  const core =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

  return prefix ? `${prefix}_${core}` : core;
}
