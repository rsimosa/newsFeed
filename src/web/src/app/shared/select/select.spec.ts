import { TestBed } from '@angular/core/testing';
import { Select, SelectOption } from './select';

const OPTIONS: SelectOption[] = [
  { value: 'a', label: 'Alpha' },
  { value: 'b', label: 'Beta' },
  { value: 'c', label: 'Gamma', disabled: true },
];

async function render(inputs: { value?: string; busy?: boolean } = {}) {
  const fixture = TestBed.createComponent(Select);
  fixture.componentRef.setInput('options', OPTIONS);
  fixture.componentRef.setInput('value', inputs.value ?? 'a');
  fixture.componentRef.setInput('label', 'Pick one');
  fixture.componentRef.setInput('busy', inputs.busy ?? false);
  const onPick = vi.fn();
  fixture.componentInstance.valueChange.subscribe(onPick);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  const select = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('mat-select')!;
  const open = async (): Promise<HTMLElement[]> => {
    select.querySelector<HTMLElement>('.mat-mdc-select-trigger')!.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return Array.from(document.querySelectorAll<HTMLElement>('mat-option'));
  };
  return { select, open, onPick };
}

describe('Select', () => {
  afterEach(() => {
    document.querySelectorAll('.cdk-overlay-container').forEach((node) => node.replaceChildren());
  });

  it('is a combobox that shows the label and the current value', async () => {
    const { select } = await render({ value: 'b' });
    expect(select.getAttribute('role')).toBe('combobox');
    expect(select.getAttribute('aria-label')).toBe('Pick one');
    expect(select.querySelector('.mat-mdc-select-value-text')!.textContent!.trim()).toBe('Beta');
  });

  it('offers the options in the order that it gets them', async () => {
    const { open } = await render();
    const options = await open();
    expect(options.map((option) => option.textContent!.trim())).toEqual(['Alpha', 'Beta', 'Gamma']);
  });

  it('emits the value that the reader picks', async () => {
    const { open, onPick } = await render();
    const options = await open();
    options[1].click();
    expect(onPick).toHaveBeenCalledWith('b');
  });

  it('does not emit the value that is already chosen', async () => {
    const { open, onPick } = await render();
    const options = await open();
    options[0].click();
    expect(onPick).not.toHaveBeenCalled();
  });

  it('turns off an option that is disabled, so the reader cannot pick it', async () => {
    const { open, onPick } = await render();
    const options = await open();
    expect(options[2].getAttribute('aria-disabled')).toBe('true');
    expect(options[1].getAttribute('aria-disabled')).toBe('false');
    options[2].click();
    expect(onPick).not.toHaveBeenCalled();
  });

  it('marks the select busy while the data loads', async () => {
    const { select } = await render({ busy: true });
    expect(select.getAttribute('aria-busy')).toBe('true');
  });
});
