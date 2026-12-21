/** Reads a saved value from localStorage. It returns null when nothing is saved or the storage is blocked. */
export function readStored(key: string): string | null {
  try {
    return globalThis.localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Saves a value in localStorage. A blocked storage keeps the choice for this visit only. */
export function writeStored(key: string, value: string): void {
  try {
    globalThis.localStorage.setItem(key, value);
  } catch {
    // The reader keeps the choice until the page closes. Nothing else is lost.
  }
}
