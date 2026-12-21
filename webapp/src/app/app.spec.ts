import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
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

  it('has the router outlet inside main', async () => {
    const { fixture, element } = setup(new Date().toISOString());
    await fixture.whenStable();
    expect(element.querySelector('main router-outlet')).not.toBeNull();
  });
});
