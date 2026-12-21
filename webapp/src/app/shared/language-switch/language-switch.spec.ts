import { TestBed } from '@angular/core/testing';
import { fakeStorage } from '../../testing/fake-storage';
import { translocoTesting } from '../../testing/transloco-testing';
import { LANGUAGE_KEY } from '../../core/i18n/language.service';
import { LanguageSwitch } from './language-switch';

async function render(saved: Record<string, string> = {}) {
  vi.stubGlobal('localStorage', fakeStorage(saved));
  vi.stubGlobal('navigator', { language: 'en-US' });
  TestBed.configureTestingModule({ imports: [translocoTesting] });
  const fixture = TestBed.createComponent(LanguageSwitch);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  const select = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('mat-select')!;
  const labelText = (): string => select.getAttribute('aria-label')!;
  const valueText = (): string =>
    select.querySelector('.mat-mdc-select-value-text')!.textContent!.trim();
  const open = async (): Promise<HTMLElement[]> => {
    select.querySelector<HTMLElement>('.mat-mdc-select-trigger')!.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return Array.from(document.querySelectorAll<HTMLElement>('mat-option'));
  };
  const choose = async (index: number): Promise<void> => {
    const options = await open();
    options[index].click();
    fixture.detectChanges();
  };
  return { valueText, labelText, open, choose };
}

describe('LanguageSwitch', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    document.documentElement.lang = 'en';
    document.querySelectorAll('.cdk-overlay-container').forEach((node) => node.replaceChildren());
  });

  it('is a combobox that shows the label and the current language', async () => {
    const { valueText, labelText } = await render();
    expect(labelText()).toBe('Language');
    expect(valueText()).toBe('English');
  });

  it('shows the saved language as the current one', async () => {
    const { valueText, labelText } = await render({ [LANGUAGE_KEY]: 'es' });
    expect(valueText()).toBe('Español');
    expect(labelText()).toBe('Idioma');
  });

  it('lists each language in its own language', async () => {
    const { open } = await render();
    const options = await open();
    expect(options.map((option) => option.textContent!.trim())).toEqual(['English', 'Español']);
  });

  it('changes the text without a reload and saves the choice', async () => {
    const { labelText, choose } = await render();
    await choose(1);
    expect(labelText()).toBe('Idioma');
    expect(localStorage.getItem(LANGUAGE_KEY)).toBe('es');
  });

  it('sets the lang attribute and the title', async () => {
    const { choose } = await render();
    await choose(1);
    TestBed.tick();
    expect(document.documentElement.lang).toBe('es');
    expect(document.title).toBe('NewsFeed: mejores historias de Hacker News');
  });

  it('keeps the language when the current one is picked again', async () => {
    const { choose } = await render();
    await choose(0);
    expect(localStorage.getItem(LANGUAGE_KEY)).toBeNull();
  });
});
