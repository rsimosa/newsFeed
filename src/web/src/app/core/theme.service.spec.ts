import { TestBed } from '@angular/core/testing';
import { fakeMatchMedia, fakeStorage } from '../testing/fake-storage';
import { THEME_KEY, THEME_SWITCHING_CLASS, ThemeService } from './theme.service';

function create(saved: Record<string, string>, prefersDark: boolean) {
  vi.stubGlobal('localStorage', fakeStorage(saved));
  vi.stubGlobal('matchMedia', fakeMatchMedia(prefersDark));
  return TestBed.inject(ThemeService);
}

describe('ThemeService', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    delete document.documentElement.dataset['theme'];
  });

  it.each([
    [
      'the dark theme when the system prefers dark and nothing is saved',
      {},
      true,
      'dark',
      undefined,
    ],
    [
      'the light theme when the system prefers light and nothing is saved',
      {},
      false,
      'light',
      undefined,
    ],
    ['the saved theme before the system theme', { [THEME_KEY]: 'light' }, true, 'light', 'light'],
    [
      'the saved dark theme when the system prefers light',
      { [THEME_KEY]: 'dark' },
      false,
      'dark',
      'dark',
    ],
    [
      'the system theme when the saved value is not a theme',
      { [THEME_KEY]: 'blue' },
      true,
      'dark',
      undefined,
    ],
  ])('uses %s', (_name, saved, prefersDark, theme, dataTheme) => {
    expect(create(saved, prefersDark).theme()).toBe(theme);
    expect(document.documentElement.dataset['theme']).toBe(dataTheme);
  });

  it('uses the light theme when the browser has no matchMedia', () => {
    vi.stubGlobal('localStorage', fakeStorage());
    vi.stubGlobal('matchMedia', undefined);
    expect(TestBed.inject(ThemeService).theme()).toBe('light');
  });

  describe('system theme changes', () => {
    afterEach(() => document.documentElement.classList.remove(THEME_SWITCHING_CLASS));

    function createWatching(saved: Record<string, string>) {
      let dark = false;
      const listeners: (() => void)[] = [];
      const types: string[] = [];
      vi.stubGlobal('localStorage', fakeStorage(saved));
      vi.stubGlobal('matchMedia', () => ({
        get matches() {
          return dark;
        },
        addEventListener: (type: string, listener: () => void) => {
          types.push(type);
          listeners.push(listener);
        },
      }));
      const service = TestBed.inject(ThemeService);
      const change = (prefersDark: boolean): void => {
        dark = prefersDark;
        listeners.forEach((listener) => listener());
      };
      return { service, change, types };
    }

    it('follows the system when no theme is saved', () => {
      const { service, change } = createWatching({});
      change(true);
      expect(service.theme()).toBe('dark');
      change(false);
      expect(service.theme()).toBe('light');
    });

    it('listens for the change event of the color scheme query', () => {
      const { types } = createWatching({});
      expect(types).toEqual(['change']);
    });

    it('ignores the system when a theme is saved', () => {
      const { service, change } = createWatching({ [THEME_KEY]: 'light' });
      change(true);
      expect(service.theme()).toBe('light');
    });

    it('ignores the system after the reader picks a theme', () => {
      const { service, change } = createWatching({});
      service.setTheme('light');
      change(true);
      expect(service.theme()).toBe('light');
    });
  });

  describe('transitions during a switch', () => {
    let frames: FrameRequestCallback[];
    const root = document.documentElement;
    const runFrame = (): void => frames.splice(0).forEach((callback) => callback(0));

    beforeEach(() => {
      frames = [];
      vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) =>
        frames.push(callback),
      );
    });

    afterEach(() => root.classList.remove(THEME_SWITCHING_CLASS));

    it('turns transitions off at once and back on after the second frame', () => {
      const service = create({}, false);
      expect(root.classList.contains(THEME_SWITCHING_CLASS)).toBe(false);
      service.setTheme('dark');
      expect(root.classList.contains(THEME_SWITCHING_CLASS)).toBe(true);
      runFrame();
      expect(root.classList.contains(THEME_SWITCHING_CLASS)).toBe(true);
      runFrame();
      expect(root.classList.contains(THEME_SWITCHING_CLASS)).toBe(false);
    });

    it('keeps transitions off until the last of two quick switches ends', () => {
      const service = create({}, false);
      service.setTheme('dark');
      runFrame();
      service.setTheme('light');
      runFrame();
      expect(root.classList.contains(THEME_SWITCHING_CLASS)).toBe(true);
      runFrame();
      runFrame();
      expect(root.classList.contains(THEME_SWITCHING_CLASS)).toBe(false);
    });

    it('does not turn transitions off when the service starts', () => {
      create({}, true);
      expect(root.classList.contains(THEME_SWITCHING_CLASS)).toBe(false);
    });

    it('leaves no class when the browser has no requestAnimationFrame', () => {
      const service = create({}, false);
      vi.stubGlobal('requestAnimationFrame', undefined);
      service.setTheme('dark');
      expect(root.classList.contains(THEME_SWITCHING_CLASS)).toBe(false);
    });
  });

  it('saves the choice and sets the attribute', () => {
    const service = create({}, false);
    service.setTheme('dark');
    expect(service.theme()).toBe('dark');
    expect(localStorage.getItem('newsfeed.theme')).toBe('dark');
    expect(document.documentElement.dataset['theme']).toBe('dark');
  });

  describe('view transition', () => {
    afterEach(() => {
      Reflect.deleteProperty(document, 'startViewTransition');
    });

    it('sets the attribute inside the callback of the transition, not before', () => {
      const start = vi.fn();
      Object.defineProperty(document, 'startViewTransition', { value: start, configurable: true });
      const service = create({}, false);

      service.setTheme('dark');

      expect(start).toHaveBeenCalledTimes(1);
      expect(document.documentElement.dataset['theme']).toBeUndefined();
      (start.mock.calls[0][0] as () => void)();
      expect(document.documentElement.dataset['theme']).toBe('dark');
    });
  });
});
