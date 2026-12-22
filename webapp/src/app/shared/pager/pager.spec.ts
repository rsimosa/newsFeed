import { ComponentFixture, TestBed } from '@angular/core/testing';
import { translocoTesting } from '../../testing/transloco-testing';
import { onTestFinished } from 'vitest';
import { Pager } from './pager';

describe('Pager', () => {
  let fixture: ComponentFixture<Pager>;
  let element: HTMLElement;
  let emitted: number[];

  function render(page: number, pageCount: number): void {
    TestBed.configureTestingModule({ imports: [translocoTesting] });
    fixture = TestBed.createComponent(Pager);
    emitted = [];
    fixture.componentInstance.pageChange.subscribe((p) => emitted.push(p));
    element = fixture.nativeElement as HTMLElement;
    document.body.append(element);
    fixture.componentRef.setInput('page', page);
    fixture.componentRef.setInput('pageCount', pageCount);
    fixture.detectChanges();
  }

  function rerender(page: number, pageCount = fixture.componentInstance.pageCount()): void {
    fixture.componentRef.setInput('page', page);
    fixture.componentRef.setInput('pageCount', pageCount);
    fixture.detectChanges();
  }

  const button = (name: string): HTMLButtonElement =>
    Array.from(element.querySelectorAll('button')).find((b) => b.textContent?.trim() === name)!;
  const live = (): string => element.querySelector('[role=status]')!.textContent!.trim();
  const input = (): HTMLInputElement => element.querySelector('input')!;

  function go(value: string): void {
    input().value = value;
    button('Go').click();
  }

  afterEach(() => document.body.replaceChildren());

  it('shows the summary text that the parent gives, and none without pages', () => {
    render(1, 3);
    fixture.componentRef.setInput('summary', 'Page 1 of 3, 25 total');
    fixture.detectChanges();
    expect(element.querySelector('.summary')!.textContent!.trim()).toBe('Page 1 of 3, 25 total');
    rerender(1, 0);
    expect(element.querySelector('.summary')!.textContent!.trim()).toBe('');
  });

  it('renders the controls and the go to page input', () => {
    render(2, 3);
    expect(element.querySelector('nav')!.getAttribute('aria-label')).toBe('Pages');
    for (const name of ['First', 'Previous', '1', '2', '3', 'Next', 'Last', 'Go']) {
      expect(button(name)).toBeTruthy();
    }
    expect(input().getAttribute('aria-label')).toBe('Go to page');
    expect(input().placeholder).toBe('#');
    expect(input().type).toBe('number');
    expect(input().getAttribute('inputmode')).toBe('numeric');
    expect(input().min).toBe('1');
    expect(input().max).toBe('3');
  });

  describe('the jump sheet', () => {
    const pill = (): HTMLButtonElement => element.querySelector('button.compact')!;
    const sheet = (): Element | null => element.querySelector('.go-group.open');

    it('opens from the status button, with the input focused', async () => {
      render(2, 5);
      expect(pill().getAttribute('aria-expanded')).toBe('false');
      expect(sheet()).toBeNull();
      pill().click();
      fixture.detectChanges();
      await fixture.whenStable();
      expect(pill().getAttribute('aria-expanded')).toBe('true');
      expect(sheet()).not.toBeNull();
      expect(document.activeElement).toBe(input());
    });

    it('closes on Escape and returns the focus to the status button', () => {
      render(2, 5);
      pill().click();
      fixture.detectChanges();
      const focus = vi.spyOn(pill(), 'focus');
      input().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      fixture.detectChanges();
      expect(sheet()).toBeNull();
      expect(focus).toHaveBeenCalledTimes(1);
    });

    it('closes after a page is typed, and asks for that page', () => {
      render(2, 5);
      pill().click();
      fixture.detectChanges();
      go('4');
      fixture.detectChanges();
      expect(emitted).toEqual([4]);
      expect(sheet()).toBeNull();
    });

    it('closes when the reader uses another page button, and asks for that page', () => {
      render(2, 5);
      pill().click();
      fixture.detectChanges();
      button('Next').click();
      fixture.detectChanges();
      expect(emitted).toEqual([3]);
      expect(sheet()).toBeNull();
      expect(pill().getAttribute('aria-expanded')).toBe('false');
    });

    it('does not let the Enter key press the status button after the sheet closes', () => {
      render(2, 5);
      pill().click();
      fixture.detectChanges();
      input().value = '3';
      const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
      input().dispatchEvent(enter);
      expect(enter.defaultPrevented).toBe(true);
      expect(emitted).toEqual([3]);
    });

    it('is disabled before the first page loads', () => {
      render(0, 0);
      expect(pill().disabled).toBe(true);
    });

    it('is disabled when there is only one page', () => {
      render(1, 1);
      expect(pill().disabled).toBe(true);
    });

    it('is enabled when there is more than one page', () => {
      render(1, 2);
      expect(pill().disabled).toBe(false);
    });
  });

  it('shows an icon and a text label on First, Previous, Next and Last', () => {
    render(2, 3);
    const icons = {
      First: 'phosphorCaretDoubleLeft',
      Previous: 'phosphorCaretLeft',
      Next: 'phosphorCaretRight',
      Last: 'phosphorCaretDoubleRight',
    };
    for (const [name, icon] of Object.entries(icons)) {
      const control = button(name);
      expect(control.querySelector('ng-icon')!.getAttribute('name')).toBe(icon);
      expect(control.querySelector('.label')!.textContent).toBe(name);
    }
  });

  it.each([
    [1, { First: true, Previous: true, Next: false, Last: false }],
    [2, { First: false, Previous: false, Next: false, Last: false }],
    [3, { First: false, Previous: false, Next: true, Last: true }],
  ])('sets the disabled state of every control on page %i of 3', (page, expected) => {
    render(page, 3);
    for (const [name, disabled] of Object.entries(expected)) {
      expect(button(name).disabled, name).toBe(disabled);
    }
  });

  it('marks only the current page with aria-current and a page label', () => {
    render(2, 3);
    const current = element.querySelectorAll('[aria-current=page]');
    expect(current).toHaveLength(1);
    expect(current[0].textContent?.trim()).toBe('2');
    expect(current[0].getAttribute('aria-label')).toBe('Page 2');
    expect(button('3').getAttribute('aria-current')).toBeNull();
  });

  it('shows a hidden ellipsis for a gap', () => {
    render(1, 25);
    const gap = element.querySelector('.ellipsis')!;
    expect(gap.textContent).toBe('…');
    expect(gap.getAttribute('aria-hidden')).toBe('true');
  });

  it('emits the page of each button', () => {
    render(2, 3);
    for (const name of ['First', 'Previous', 'Next', 'Last', '3']) {
      button(name).click();
    }
    expect(emitted).toEqual([1, 1, 3, 3, 3]);
  });

  function showButtonsAsVisible(): void {
    const offsetParent = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetParent');
    Object.defineProperty(HTMLElement.prototype, 'offsetParent', {
      configurable: true,
      get() {
        return this.parentElement;
      },
    });
    onTestFinished(() => {
      Object.defineProperty(HTMLElement.prototype, 'offsetParent', offsetParent!);
    });
  }

  it('keeps the focus where it is when the reader asks for the current page', async () => {
    showButtonsAsVisible();
    render(1, 20);
    button('1').click();
    rerender(5);
    TestBed.tick();
    await Promise.resolve();
    TestBed.tick();
    expect(document.activeElement).toBe(document.body);
  });

  it('moves the focus to the chosen page when the page buttons are reused', async () => {
    showButtonsAsVisible();
    render(1, 20);
    const five = button('5');
    five.focus();
    five.click();
    rerender(5);
    TestBed.tick();
    await Promise.resolve();
    TestBed.tick();
    expect(document.activeElement?.getAttribute('aria-current')).toBe('page');
    expect(document.activeElement?.textContent?.trim()).toBe('5');
  });

  it.each([
    ['clamps a typed page above the last page to the last page', 1, '99', [3]],
    ['clamps the typed page 0 to page 1', 2, '0', [1]],
    ['does nothing for an empty value', 1, '', []],
  ])('%s', (_name, page, value, expected) => {
    render(page, 3);
    go(value);
    expect(emitted).toEqual(expected);
  });

  it('emits the typed page on Enter and cuts decimals', () => {
    render(1, 5);
    input().value = '2.7';
    input().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    expect(emitted).toEqual([2]);
  });

  it('sets aria-busy and keeps the buttons enabled while busy', () => {
    render(2, 3);
    fixture.componentRef.setInput('busy', true);
    fixture.detectChanges();
    expect(element.querySelector('nav')!.getAttribute('aria-busy')).toBe('true');
    expect(button('Next').disabled).toBe(false);
  });

  it('keeps the live region empty until the page changes, then announces', () => {
    render(1, 3);
    expect(live()).toBe('');
    rerender(2);
    expect(live()).toBe('Page 2 of 3');
  });

  it('stays silent when no page has loaded', () => {
    render(0, 0);
    rerender(0, 0);
    expect(live()).toBe('');
    expect(element.querySelector('.compact')!.textContent?.trim()).toBe('');
  });

  it('shows the short status in the compact text', () => {
    render(2, 3);
    expect(element.querySelector('.compact')!.textContent?.trim()).toBe('2 / 3');
  });

  it('stays silent when pageCount is 0 after a change', () => {
    render(1, 3);
    rerender(2);
    rerender(2, 0);
    expect(live()).toBe('');
  });
});
