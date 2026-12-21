import { TestBed } from '@angular/core/testing';
import { translocoTesting } from '../../testing/transloco-testing';
import { MAX_TOASTS, Toast, TOAST_DURATION_MS } from './toast';

function setup(): Toast {
  TestBed.configureTestingModule({ imports: [translocoTesting] });
  return TestBed.inject(Toast);
}

const texts = (toast: Toast): string[] => toast.messages().map((message) => message.text);

describe('Toast', () => {
  afterEach(() => vi.useRealTimers());

  it('adds translated messages, the newest last', () => {
    const toast = setup();
    toast.show('toast.saved');
    toast.show('toast.removed');
    expect(texts(toast)).toEqual(['Story saved', 'Story removed']);
  });

  it('closes only the message with the given id', () => {
    const toast = setup();
    toast.show('toast.saved');
    toast.show('toast.removed');
    const [first, second] = toast.messages();
    toast.dismiss(first.id);
    expect(toast.messages()).toEqual([second]);
    toast.dismiss(999);
    expect(toast.messages()).toEqual([second]);
  });

  it('removes the oldest message when the limit is passed', () => {
    const toast = setup();
    for (let count = 0; count < MAX_TOASTS + 1; count++) {
      toast.show('toast.saved');
    }
    expect(toast.messages().map((message) => message.id)).toEqual([2, 3, 4]);
  });

  it('closes each message by itself, the oldest first', () => {
    vi.useFakeTimers();
    const toast = setup();
    toast.show('toast.saved');
    vi.advanceTimersByTime(TOAST_DURATION_MS - 1);
    toast.show('toast.removed');
    expect(toast.messages()).toHaveLength(2);

    vi.advanceTimersByTime(1);
    expect(texts(toast)).toEqual(['Story removed']);

    vi.advanceTimersByTime(TOAST_DURATION_MS);
    expect(toast.messages()).toEqual([]);
  });

  it('keeps every message while the reader points at the stack', () => {
    vi.useFakeTimers();
    const toast = setup();
    toast.show('toast.saved');
    toast.hold();
    toast.show('toast.removed');
    vi.advanceTimersByTime(TOAST_DURATION_MS * 3);
    expect(toast.messages()).toHaveLength(2);
  });

  it('starts the time of every message again when the reader leaves', () => {
    vi.useFakeTimers();
    const toast = setup();
    toast.show('toast.saved');
    toast.show('toast.removed');
    toast.hold();
    vi.advanceTimersByTime(TOAST_DURATION_MS * 2);

    toast.release();
    vi.advanceTimersByTime(TOAST_DURATION_MS - 1);
    expect(toast.messages()).toHaveLength(2);
    vi.advanceTimersByTime(1);
    expect(toast.messages()).toEqual([]);
  });

  it('does not close a new message after its old timer, when the old message left the stack', () => {
    vi.useFakeTimers();
    const toast = setup();
    for (let count = 0; count < MAX_TOASTS; count++) {
      toast.show('toast.saved');
    }
    toast.show('toast.removed');
    expect(toast.messages().map((message) => message.id)).toEqual([2, 3, 4]);
    vi.advanceTimersByTime(TOAST_DURATION_MS);
    expect(toast.messages()).toEqual([]);
  });
});
