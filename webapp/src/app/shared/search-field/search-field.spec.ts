import { TestBed } from '@angular/core/testing';
import { SearchField } from './search-field';

function render(value = '') {
  const fixture = TestBed.createComponent(SearchField);
  fixture.componentRef.setInput('value', value);
  fixture.componentRef.setInput('label', 'Search');
  fixture.componentRef.setInput('placeholder', 'Type here');
  fixture.componentRef.setInput('clearLabel', 'Clear search');
  fixture.componentRef.setInput('maxLength', 20);
  fixture.componentRef.setInput('inputId', 'the-input');
  const onChange = vi.fn();
  fixture.componentInstance.valueChange.subscribe(onChange);
  document.body.append(fixture.nativeElement as HTMLElement);
  fixture.detectChanges();
  const element = fixture.nativeElement as HTMLElement;
  const input = element.querySelector('input')!;
  const type = (text: string): void => {
    input.value = text;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };
  return { fixture, element, input, onChange, type };
}

describe('SearchField', () => {
  afterEach(() => document.body.replaceChildren());

  it('is a search input with an accessible name, a limit, and the id that it gets', () => {
    const { input } = render();
    expect(input.getAttribute('aria-label')).toBe('Search');
    expect(input.placeholder).toBe('Type here');
    expect(input.type).toBe('search');
    expect(input.maxLength).toBe(20);
    expect(input.id).toBe('the-input');
  });

  it('emits the typed text and shows the clear button only with text', () => {
    const { fixture, element, onChange, type } = render();
    expect(element.querySelector('button')).toBeNull();
    type('rust');
    expect(onChange).toHaveBeenCalledWith('rust');
    fixture.componentRef.setInput('value', 'rust');
    fixture.detectChanges();
    expect(element.querySelector('button')!.getAttribute('aria-label')).toBe('Clear search');
  });

  it('shows the text that the parent gives', () => {
    const { fixture, input } = render();
    fixture.componentRef.setInput('value', 'from the url');
    fixture.detectChanges();
    expect(input.value).toBe('from the url');
  });

  it('clears the text with the keyboard and returns the focus to the input', () => {
    const { element, input, onChange } = render('rust');
    const clear = element.querySelector<HTMLButtonElement>('button')!;
    clear.focus();
    expect(document.activeElement).toBe(clear);
    clear.click();
    expect(onChange).toHaveBeenLastCalledWith('');
    expect(document.activeElement).toBe(input);
  });
});
