import { TestBed } from '@angular/core/testing';
import { translocoTesting } from '../../testing/transloco-testing';
import { Toast } from './toast';
import { ToastStack } from './toast-stack';

function setup() {
  TestBed.configureTestingModule({ imports: [translocoTesting] });
  const toast = TestBed.inject(Toast);
  const fixture = TestBed.createComponent(ToastStack);
  const element = fixture.nativeElement as HTMLElement;
  return { toast, fixture, element };
}

describe('ToastStack', () => {
  it('shows each message with a Close button that has an accessible name', () => {
    const { toast, fixture, element } = setup();
    toast.show('toast.saved');
    toast.show('toast.removed');
    fixture.detectChanges();
    const items = [...element.querySelectorAll('.toast')];
    expect(items.map((item) => item.querySelector('.text')?.textContent)).toEqual([
      'Story saved',
      'Story removed',
    ]);
    expect(
      items.every((item) => item.querySelector('button')?.getAttribute('aria-label') === 'Close'),
    ).toBe(true);
  });

  it('closes a message with its Close button', () => {
    const { toast, fixture, element } = setup();
    toast.show('toast.saved');
    toast.show('toast.removed');
    fixture.detectChanges();
    element.querySelector<HTMLButtonElement>('.toast button')!.click();
    expect(toast.messages().map((message) => message.text)).toEqual(['Story removed']);
  });

  it.each([
    ['pointerenter', 'hold'],
    ['pointerleave', 'release'],
    ['focusin', 'hold'],
    ['focusout', 'release'],
  ] as const)('calls %s -> %s on the service', (eventName, method) => {
    const { toast, fixture, element } = setup();
    const spy = vi.spyOn(toast, method);
    toast.show('toast.saved');
    fixture.detectChanges();
    element.querySelector('.stack')!.dispatchEvent(new Event(eventName));
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('marks only the newest toast as the front toast', () => {
    const { toast, fixture, element } = setup();
    toast.show('toast.saved');
    toast.show('toast.removed');
    fixture.detectChanges();
    const fronts = [...element.querySelectorAll('.toast')].map((item) =>
      item.classList.contains('front'),
    );
    expect(fronts).toEqual([false, true]);
  });

  it('shows a check icon and the success class only for a success toast', () => {
    const { toast, fixture, element } = setup();
    toast.show('toast.saved', 'success');
    toast.show('toast.removed');
    fixture.detectChanges();
    const items = [...element.querySelectorAll('.toast')];
    expect(items.map((item) => item.classList.contains('success'))).toEqual([true, false]);
    expect(items.map((item) => item.querySelector('.icon') !== null)).toEqual([true, false]);
  });

  it('has a polite live region that holds the messages', () => {
    const { element } = setup();
    expect(element.querySelector('.stack')?.getAttribute('aria-live')).toBe('polite');
  });
});
