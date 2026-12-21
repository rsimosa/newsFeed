import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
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
  it('has the brand in the header', async () => {
    const { fixture, element } = setup();
    await fixture.whenStable();
    expect(element.querySelector('header .brand-name')!.textContent).toBe('NewsFeed');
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
