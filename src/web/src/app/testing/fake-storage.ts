/** A Map-backed stand-in for localStorage, to stub with vi.stubGlobal. */
export function fakeStorage(initial: Record<string, string> = {}): Storage {
  const data = new Map(Object.entries(initial));
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key: string) => data.get(key) ?? null,
    key: (index: number) => Array.from(data.keys())[index] ?? null,
    removeItem: (key: string) => void data.delete(key),
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

/** A stand-in for matchMedia that answers the dark color scheme query. */
export function fakeMatchMedia(prefersDark: boolean): typeof matchMedia {
  return ((query: string) => ({
    matches: query === '(prefers-color-scheme: dark)' && prefersDark,
    media: query,
    addListener: () => undefined,
    removeListener: () => undefined,
  })) as unknown as typeof matchMedia;
}
