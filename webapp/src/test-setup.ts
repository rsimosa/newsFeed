/**
 * jsdom has no ResizeObserver. A component that observes its size would throw in a test that does
 * not stub it. This no-op class keeps those tests quiet. A test that needs to drive the observer
 * stubs its own class with `vi.stubGlobal`.
 */
class NoopResizeObserver {
  observe(): void {
    // Nothing to watch in jsdom.
  }
  unobserve(): void {
    // Nothing to watch in jsdom.
  }
  disconnect(): void {
    // Nothing to watch in jsdom.
  }
}

if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = NoopResizeObserver;
}
