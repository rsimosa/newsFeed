import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { TranslocoService } from '@jsverse/transloco';
import { translocoTesting } from '../../testing/transloco-testing';
import { LanguageService } from './language.service';

function create(browser: unknown) {
  vi.stubGlobal('navigator', browser);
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
    ['es-MX', 'es'],
    ['fr-FR', 'en'],
  ])('uses the browser language %s as %s', (browserLanguage, expected) => {
    expect(create({ language: browserLanguage }).language()).toBe(expected);
  });

  it.each([undefined, {}])('uses English when the browser reports %j', (browser) => {
    expect(create(browser).language()).toBe('en');
  });

  it('sets the active language, the lang attribute and the title', () => {
    const service = create({ language: 'en' });
    expect(document.documentElement.lang).toBe('en');
    expect(TestBed.inject(DOCUMENT).title).toBe('NewsFeed: top Hacker News stories');
    service.setLanguage('es');
    TestBed.tick();
    expect(TestBed.inject(TranslocoService).getActiveLang()).toBe('es');
    expect(document.documentElement.lang).toBe('es');
    expect(document.title).toBe('NewsFeed: mejores historias de Hacker News');
  });
});
