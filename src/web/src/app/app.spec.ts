import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { fakeStorage } from './testing/fake-storage';
import { translocoTesting } from './testing/transloco-testing';

function setup() {
  TestBed.configureTestingModule({
    imports: [translocoTesting],
    providers: [provideRouter([])],
  });
  const fixture = TestBed.createComponent(App);
  return { fixture, element: fixture.nativeElement as HTMLElement };
}

describe('App', () => {
  beforeEach(() => vi.stubGlobal('localStorage', fakeStorage()));

  afterEach(() => {
    vi.unstubAllGlobals();
    document.documentElement.lang = 'en';
  });

  it('has the brand and the language switch in the header', async () => {
    const { fixture, element } = setup();
    await fixture.whenStable();
    const header = element.querySelector('header')!;
    expect(header.querySelector('.brand-name')!.textContent).toBe('NewsFeed');
    expect(header.querySelector('app-language-switch mat-select')).not.toBeNull();
  });

  it('moves the focus to the list from the skip link', async () => {
    const { fixture, element } = setup();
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
    const { fixture, element } = setup();
    await fixture.whenStable();
    expect(element.querySelector('main router-outlet')).not.toBeNull();
  });
});
