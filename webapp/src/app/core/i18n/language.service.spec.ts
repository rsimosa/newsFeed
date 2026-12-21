import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { TranslocoService } from '@jsverse/transloco';
import { fakeStorage } from '../../testing/fake-storage';
import { translocoTesting } from '../../testing/transloco-testing';
import { LANGUAGE_KEY, LanguageService } from './language.service';

function create(saved: Record<string, string>, browserLanguage: string) {
  vi.stubGlobal('localStorage', fakeStorage(saved));
  vi.stubGlobal('navigator', { language: browserLanguage });
  TestBed.configureTestingModule({ imports: [translocoTesting] });
  const service = TestBed.inject(LanguageService);
  TestBed.tick();
  return service;
}

describe('LanguageService', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    document.documentElement.lang = 'en';
  });

  it.each([
    ['the saved language first', { [LANGUAGE_KEY]: 'es' }, 'en-US', 'es'],
    ['the browser language when nothing is saved', {}, 'es-MX', 'es'],
    ['English when the browser language has no file', {}, 'fr-FR', 'en'],
    [
      'the browser language when the saved value is not a language',
      { [LANGUAGE_KEY]: 'fr' },
      'es',
      'es',
    ],
  ])('uses %s', (_name, saved, browserLanguage, expected) => {
    expect(create(saved, browserLanguage).language()).toBe(expected);
  });

  it.each([undefined, {}])('uses English when the browser reports %j', (browser) => {
    vi.stubGlobal('localStorage', fakeStorage());
    vi.stubGlobal('navigator', browser);
    TestBed.configureTestingModule({ imports: [translocoTesting] });
    expect(TestBed.inject(LanguageService).language()).toBe('en');
  });

  it('saves the choice, and sets the lang attribute and the title', () => {
    const service = create({}, 'en');
    expect(document.documentElement.lang).toBe('en');
    expect(TestBed.inject(DOCUMENT).title).toBe('NewsFeed: top Hacker News stories');
    service.setLanguage('es');
    TestBed.tick();
    expect(localStorage.getItem('newsfeed.language')).toBe('es');
    expect(TestBed.inject(TranslocoService).getActiveLang()).toBe('es');
    expect(document.documentElement.lang).toBe('es');
    expect(document.title).toBe('NewsFeed: mejores historias de Hacker News');
  });

  it('keeps working when the storage is blocked', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    });
    vi.stubGlobal('navigator', { language: 'es' });
    TestBed.configureTestingModule({ imports: [translocoTesting] });
    const service = TestBed.inject(LanguageService);
    service.setLanguage('en');
    expect(service.language()).toBe('en');
  });
});
