import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { App } from './app';
import { StoriesStore } from './features/stories/data/stories.store';
import { fakeMatchMedia, fakeStorage } from './testing/fake-storage';
import { translocoTesting } from './testing/transloco-testing';

const SECOND_MS = 1000;

function setup(updatedAt: string | undefined) {
  const store = { updatedAt: signal<string | undefined>(updatedAt) };
  TestBed.configureTestingModule({
    imports: [translocoTesting],
    providers: [provideRouter([]), { provide: StoriesStore, useValue: store }],
  });
  const fixture = TestBed.createComponent(App);
  return { fixture, store, element: fixture.nativeElement as HTMLElement };
}

describe('App', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', fakeStorage());
    vi.stubGlobal('matchMedia', fakeMatchMedia(false));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    document.documentElement.lang = 'en';
    delete document.documentElement.dataset['theme'];
  });

  it('has the brand, the language switch and the theme toggle in the header', async () => {
    const { fixture, element } = setup(new Date().toISOString());
    await fixture.whenStable();
    const header = element.querySelector('header')!;
    expect(header.querySelector('.brand-name')!.textContent).toBe('NewsFeed');
    expect(header.querySelector('nav')).toBeNull();
    expect(header.querySelector('app-language-switch mat-select')).not.toBeNull();
    expect(header.querySelector('app-theme-toggle button')).not.toBeNull();
    expect(header.querySelector('app-search-field')).toBeNull();
  });

  it('shows when the data was updated', async () => {
    const { fixture, store, element } = setup(new Date().toISOString());
    await fixture.whenStable();
    expect(element.querySelector('.updated')!.textContent).toContain('Updated');
    store.updatedAt.set(undefined);
    await fixture.whenStable();
    expect(element.querySelector('.updated')).toBeNull();
  });

  it('counts the seconds since the update, then the minutes', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
    vi.setSystemTime(new Date('2026-01-01T00:01:00Z'));
    const { fixture, element } = setup('2026-01-01T00:00:54Z');
    await fixture.whenStable();
    expect(element.querySelector('.updated')!.textContent).toContain('6 sec');
    vi.advanceTimersByTime(SECOND_MS);
    await fixture.whenStable();
    expect(element.querySelector('.updated')!.textContent).toContain('7 sec');
    vi.advanceTimersByTime(53 * SECOND_MS);
    await fixture.whenStable();
    expect(element.querySelector('.updated')!.textContent).toContain('1 min');
  });

  it('moves the focus to the list from the skip link', async () => {
    const { fixture, element } = setup(new Date().toISOString());
    fixture.autoDetectChanges();
    await fixture.whenStable();
    document.body.append(element);
    const list = document.createElement('div');
    list.id = 'stories-list';
    list.tabIndex = -1;
    element.append(list);
    element.querySelector<HTMLAnchorElement>('a.skip')!.click();
    expect(document.activeElement).toBe(list);
    element.remove();
  });

  describe('banner click', () => {
    function clickBanner(url: string, init: MouseEventInit = {}, calm = false) {
      vi.stubGlobal('matchMedia', (query: string) => ({
        matches: query === '(prefers-reduced-motion: reduce)' && calm,
        media: query,
        addListener: () => undefined,
        removeListener: () => undefined,
      }));
      const scrollTo = vi.fn();
      vi.stubGlobal('scrollTo', scrollTo);
      const { fixture, element } = setup(new Date().toISOString());
      const router = TestBed.inject(Router);
      vi.spyOn(router, 'url', 'get').mockReturnValue(url);
      const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
      fixture.detectChanges();
      const event = new MouseEvent('click', { bubbles: true, cancelable: true, ...init });
      element.querySelector<HTMLAnchorElement>('a.brand')!.dispatchEvent(event);
      return { scrollTo, navigate, event };
    }

    it('opens the home page from another page', () => {
      const { navigate, scrollTo, event } = clickBanner('/authors/ada');
      expect(navigate).toHaveBeenCalledWith('/');
      expect(scrollTo).not.toHaveBeenCalled();
      expect(event.defaultPrevented).toBe(true);
    });

    it('scrolls smoothly to the top on the home page, with the query kept', () => {
      const { navigate, scrollTo } = clickBanner('/?q=ada');
      expect(navigate).not.toHaveBeenCalled();
      expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
    });

    it('scrolls with no animation when the reader prefers reduced motion', () => {
      const { scrollTo } = clickBanner('/', {}, true);
      expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'auto' });
    });

    it('keeps the browser default for a click with a modifier key', () => {
      const { navigate, scrollTo, event } = clickBanner('/authors/ada', { ctrlKey: true });
      expect(navigate).not.toHaveBeenCalled();
      expect(scrollTo).not.toHaveBeenCalled();
      expect(event.defaultPrevented).toBe(false);
    });
  });

  it('has the router outlet inside main', async () => {
    const { fixture, element } = setup(new Date().toISOString());
    await fixture.whenStable();
    expect(element.querySelector('main router-outlet')).not.toBeNull();
  });
});
