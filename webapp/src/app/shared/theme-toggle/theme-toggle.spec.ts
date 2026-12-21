import { TestBed } from '@angular/core/testing';
import { fakeMatchMedia, fakeStorage } from '../../testing/fake-storage';
import { translocoTesting } from '../../testing/transloco-testing';
import { THEME_KEY } from '../../core/theme.service';
import { ThemeToggle } from './theme-toggle';

function render(prefersDark: boolean) {
  vi.stubGlobal('localStorage', fakeStorage());
  vi.stubGlobal('matchMedia', fakeMatchMedia(prefersDark));
  TestBed.configureTestingModule({ imports: [translocoTesting] });
  const fixture = TestBed.createComponent(ThemeToggle);
  fixture.detectChanges();
  const button = (fixture.nativeElement as HTMLElement).querySelector('button')!;
  return { fixture, button };
}

function shownIcon(button: HTMLButtonElement): string | null {
  return button.querySelector('ng-icon.shown')!.getAttribute('name');
}

describe('ThemeToggle', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    delete document.documentElement.dataset['theme'];
  });

  it('is a labelled button that is not pressed in the light theme', () => {
    const { button } = render(false);
    expect(button.getAttribute('aria-label')).toBe('Dark theme');
    expect(button.getAttribute('aria-pressed')).toBe('false');
    expect(shownIcon(button)).toBe('phosphorMoon');
  });

  it('is pressed in the dark theme when the system prefers dark', () => {
    const { button } = render(true);
    expect(button.getAttribute('aria-pressed')).toBe('true');
    expect(shownIcon(button)).toBe('phosphorSun');
    expect(document.documentElement.dataset['theme']).toBeUndefined();
  });

  it('changes the theme and saves it on each press', () => {
    const { fixture, button } = render(false);
    button.click();
    fixture.detectChanges();
    expect(document.documentElement.dataset['theme']).toBe('dark');
    expect(localStorage.getItem(THEME_KEY)).toBe('dark');
    expect(button.getAttribute('aria-pressed')).toBe('true');
    button.click();
    fixture.detectChanges();
    expect(document.documentElement.dataset['theme']).toBe('light');
    expect(localStorage.getItem(THEME_KEY)).toBe('light');
    expect(button.getAttribute('aria-pressed')).toBe('false');
  });

  it('keeps both icons and fades only after the first press', () => {
    const { fixture, button } = render(false);
    expect(button.querySelectorAll('ng-icon')).toHaveLength(2);
    expect(button.classList.contains('animated')).toBe(false);
    button.click();
    fixture.detectChanges();
    expect(button.classList.contains('animated')).toBe(true);
    expect(shownIcon(button)).toBe('phosphorSun');
  });
});
